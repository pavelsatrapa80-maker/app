import { chromium } from 'playwright';
import { parse, isValid } from 'date-fns';
import { cs } from 'date-fns/locale';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z DoJihlavy formátu
 * Formáty: "3. 4. 2026" nebo "30. 3. - 13. 4. 2026" nebo "7. 2. - 6. 4. 2026"
 */
function parseDojihlavyDate(dateString, timeString) {
  if (!dateString) return null;
  
  const cleanDate = dateString.trim();
  
  // Formát s časem: "3. 4. 2026" + "15:00"
  const singleDayMatch = cleanDate.match(/(\d{1,2})\. (\d{1,2})\. (\d{4})/);
  if (singleDayMatch && !cleanDate.includes('-')) {
    const [, day, month, year] = singleDayMatch;
    
    let hour = 19;
    let minute = 0;
    let isAllDay = true;
    
    if (timeString) {
      const timeMatch = timeString.match(/(\d{1,2}):(\d{2})/);
      if (timeMatch) {
        hour = parseInt(timeMatch[1]);
        minute = parseInt(timeMatch[2]);
        isAllDay = false;
      }
    }
    
    // OPRAVA TIMEZONE: Použij createPragueDate
    const startAt = createPragueDate(parseInt(year), parseInt(month), parseInt(day), hour, minute);
    return { startAt, endAt: null, isAllDay };
  }
  
  // Formát rozsahu: "30. 3. - 13. 4. 2026"
  const rangeMatch = cleanDate.match(/(\d{1,2})\. (\d{1,2})\. - (\d{1,2})\. (\d{1,2})\. (\d{4})/);
  if (rangeMatch) {
    const [, startDay, startMonth, endDay, endMonth, year] = rangeMatch;
    // OPRAVA TIMEZONE: Použij createPragueDate
    const startAt = createPragueDate(parseInt(year), parseInt(startMonth), parseInt(startDay), 0, 0);
    const endAt = createPragueDate(parseInt(year), parseInt(endMonth), parseInt(endDay), 23, 59);
    return { startAt, endAt, isAllDay: true };
  }
  
  return null;
}

/**
 * Mapování DoJihlavy kategorií
 */
function mapDojihlavyCategory(tags) {
  const tagLower = tags.map(t => t.toLowerCase());
  
  if (tagLower.includes('koncert')) return 'hudba';
  if (tagLower.includes('divadlo')) return 'divadlo';
  if (tagLower.includes('sport')) return 'sport';
  if (tagLower.includes('pro děti')) return 'pro-deti';
  if (tagLower.includes('workshop')) return 'vzdělání';
  if (tagLower.includes('přednáška')) return 'vzdělání';
  if (tagLower.includes('gastro')) return 'gastro';
  if (tagLower.includes('tanec')) return 'kultura';
  if (tagLower.includes('film')) return 'kultura';
  if (tagLower.includes('výstava')) return 'kultura';
  if (tagLower.includes('vernisáž')) return 'kultura';
  if (tagLower.includes('festival')) return 'kultura';
  
  return 'ostatní';
}

/**
 * Scrape jedné stránky
 */
async function scrapePage(page, pageNum = 1) {
  const url = `https://www.dojihlavy.cz/akce${pageNum > 1 ? `?page=${pageNum}` : ''}`;
  console.log(`Scraping ${url}...`);
  
  await page.goto(url, {
    waitUntil: 'networkidle',
    timeout: 30000
  });
  
  // Počkej na články
  await page.waitForSelector('.article_block', { timeout: 10000 });
  
  // Extrahuj akce
  const events = await page.$$eval('.article_block', (articles) => {
    return articles.map(article => {
      const titleEl = article.querySelector('.article_block--title');
      const dateTimeDiv = article.querySelector('.flex.flex-col');
      const dateEl = dateTimeDiv?.querySelector('div:first-child');
      const timeEl = dateTimeDiv?.querySelector('div:nth-child(2)');
      const descEl = article.querySelector('p');
      const imageEl = article.querySelector('.article_block--img img');
      const tags = Array.from(article.querySelectorAll('.tag')).map(t => t.textContent.trim());
      const linkEl = article.getAttribute('href');
      
      return {
        title: titleEl?.textContent?.trim(),
        dateText: dateEl?.textContent?.trim(),
        timeText: timeEl?.textContent?.trim(),
        description: descEl?.textContent?.trim(),
        imageUrl: imageEl?.src,
        tags,
        detailUrl: linkEl ? (linkEl.startsWith('http') ? linkEl : `https://www.dojihlavy.cz${linkEl}`) : null,
      };
    });
  });
  
  return events.filter(e => e.title && e.dateText);
}

/**
 * Hlavní scraper funkce
 */
export async function runDojihlavyScraper(source, maxPages = 2) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  
  let savedCount = 0;
  let allEvents = [];
  
  try {
    // Scrape prvních N stránek
    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const events = await scrapePage(page, pageNum);
      allEvents = allEvents.concat(events);
      
      if (events.length === 0) {
        break;
      }
    }
    
    console.log(`Processing ${allEvents.length} events...`);
    
    // Zpracuj události
    for (const event of allEvents) {
      try {
        if (!event.title || !event.dateText) {
          continue;
        }
        
        // Ignoruj zrušené akce
        if (event.title.toUpperCase().includes('ZRUŠENO')) {
          console.log(`Skipping cancelled event: ${event.title}`);
          continue;
        }
        
        // Parse datum
        const dateInfo = parseDojihlavyDate(event.dateText, event.timeText);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping event with invalid date: ${event.title} (${event.dateText})`);
          continue;
        }
        
        // Kategorie
        const category = mapDojihlavyCategory(event.tags);
        
        // Hash
        const hash = eventHash(event.title, dateInfo.startAt, 'DoJihlavy.cz');
        
        // Slug s unikátním suffixem
        const slug = generateSlug(event.title, dateInfo.startAt, hash);
        
        // Vytvoř event data
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: event.description || event.title,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt,
          isAllDay: dateInfo.isAllDay,
          venueName: 'DoJihlavy.cz',
          address: 'Různá místa v Jihlavě',
          city: 'Jihlava',
          imageUrl: event.imageUrl,
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
          organizerName: 'Různí organizátoři',
          organizerWeb: 'https://www.dojihlavy.cz',
          price: 0,
          hash,
          status: 'active',
        };
        
        // Upsert
        const existingEvent = await Event.findOne({ hash });
        
        if (existingEvent) {
          await Event.updateOne(
            { hash },
            { $set: { ...eventData, id: existingEvent.id } }
          );
        } else {
          await Event.create(eventData);
        }
        
        savedCount++;
        console.log(`Saved: ${event.title}`);
        
      } catch (error) {
        console.error(`Error processing event ${event.title}:`, error.message);
      }
    }
    
  } finally {
    await browser.close();
  }
  
  return savedCount;
}
