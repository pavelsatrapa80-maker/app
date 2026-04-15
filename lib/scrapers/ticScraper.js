import { chromium } from 'playwright';
import { parse, isValid } from 'date-fns';
import { cs } from 'date-fns/locale';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, mapCategory, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z TIC formátu
 * Příklady:
 * - "19. 3. 2026 10:00 - 16:00"
 * - "19. 3. 2026 16:30"
 * - "25. 2. 2026 16:00 - 20. 3. 2026 17:00"
 * - "16. 1. 2026 - 29. 3. 2026"
 */
function parseTicDate(dateString) {
  const cleanDate = dateString.trim();
  
  // Formát: "DD. M. YYYY HH:mm - HH:mm" (stejný den)
  const sameDayMatch = cleanDate.match(/(\d{1,2})\. (\d{1,2})\. (\d{4}) (\d{1,2}):(\d{2}) - (\d{1,2}):(\d{2})/);
  if (sameDayMatch) {
    const [, day, month, year, startHour, startMin, endHour, endMin] = sameDayMatch;
    // OPRAVA TIMEZONE: Použij createPragueDate
    const startAt = createPragueDate(parseInt(year), parseInt(month), parseInt(day), parseInt(startHour), parseInt(startMin));
    const endAt = createPragueDate(parseInt(year), parseInt(month), parseInt(day), parseInt(endHour), parseInt(endMin));
    return { startAt, endAt, isAllDay: false };
  }
  
  // Formát: "DD. M. YYYY HH:mm" (jen start)
  const singleTimeMatch = cleanDate.match(/(\d{1,2})\. (\d{1,2})\. (\d{4}) (\d{1,2}):(\d{2})/);
  if (singleTimeMatch) {
    const [, day, month, year, hour, min] = singleTimeMatch;
    // OPRAVA TIMEZONE: Použij createPragueDate
    const startAt = createPragueDate(parseInt(year), parseInt(month), parseInt(day), parseInt(hour), parseInt(min));
    return { startAt, endAt: null, isAllDay: false };
  }
  
  // Formát: "DD. M. YYYY HH:mm - DD. M. YYYY HH:mm" (různé dny)
  const multiDayTimeMatch = cleanDate.match(/(\d{1,2})\. (\d{1,2})\. (\d{4}) (\d{1,2}):(\d{2}) - (\d{1,2})\. (\d{1,2})\. (\d{4}) (\d{1,2}):(\d{2})/);
  if (multiDayTimeMatch) {
    const [, startDay, startMonth, startYear, startHour, startMin, endDay, endMonth, endYear, endHour, endMin] = multiDayTimeMatch;
    // OPRAVA TIMEZONE: Použij createPragueDate
    const startAt = createPragueDate(parseInt(startYear), parseInt(startMonth), parseInt(startDay), parseInt(startHour), parseInt(startMin));
    const endAt = createPragueDate(parseInt(endYear), parseInt(endMonth), parseInt(endDay), parseInt(endHour), parseInt(endMin));
    return { startAt, endAt, isAllDay: false };
  }
  
  // Formát: "DD. M. YYYY - DD. M. YYYY" (celé dny)
  const dateRangeMatch = cleanDate.match(/(\d{1,2})\. (\d{1,2})\. (\d{4}) - (\d{1,2})\. (\d{1,2})\. (\d{4})/);
  if (dateRangeMatch) {
    const [, startDay, startMonth, startYear, endDay, endMonth, endYear] = dateRangeMatch;
    // OPRAVA TIMEZONE: Použij createPragueDate (celodenní začíná 0:00)
    const startAt = createPragueDate(parseInt(startYear), parseInt(startMonth), parseInt(startDay), 0, 0);
    const endAt = createPragueDate(parseInt(endYear), parseInt(endMonth), parseInt(endDay), 23, 59);
    return { startAt, endAt, isAllDay: true };
  }
  
  // Formát: "DD. M. YYYY" (jediný den)
  const singleDayMatch = cleanDate.match(/(\d{1,2})\. (\d{1,2})\. (\d{4})/);
  if (singleDayMatch) {
    const [, day, month, year] = singleDayMatch;
    // OPRAVA TIMEZONE: Použij createPragueDate
    const startAt = createPragueDate(parseInt(year), parseInt(month), parseInt(day), 0, 0);
    return { startAt, endAt: null, isAllDay: true };
  }
  
  return null;
}

/**
 * Scrape jedné stránky (max 9 akcí)
 */
async function scrapePage(page, pageNum) {
  let url = 'https://tic.muhb.cz/kalendar-akci/';
  if (pageNum > 1) {
    url += `?pg=${pageNum}`;
  }
  
  console.log(`Scraping page ${pageNum}: ${url}`);
  await page.goto(url, { waitUntil: 'networkidle' });
  
  // Počkej na akce
  await page.waitForSelector('#akce-block .box', { timeout: 10000 });
  
  // Získej všechny akce
  const events = await page.$$eval('#akce-block .box', (boxes) => {
    return boxes.map(box => {
      const link = box.querySelector('a.box_link');
      const title = box.querySelector('.title')?.textContent?.trim();
      const datum = box.querySelector('.datum_konani')?.textContent?.trim();
      const imageDiv = box.querySelector('.img_bcg');
      const imageStyle = imageDiv?.getAttribute('style') || '';
      const imageMatch = imageStyle.match(/url\(([^)]+)\)/);
      const imageUrl = imageMatch ? imageMatch[1].replace(/["']/g, '') : null;
      const stitky = Array.from(box.querySelectorAll('.stitek')).map(s => s.textContent.trim());
      const detailUrl = link?.getAttribute('href');
      
      return {
        title,
        datum,
        imageUrl: imageUrl ? (imageUrl.startsWith('http') ? imageUrl : `https://tic.muhb.cz${imageUrl}`) : null,
        categories: stitky,
        detailUrl: detailUrl ? (detailUrl.startsWith('http') ? detailUrl : `https://tic.muhb.cz${detailUrl}`) : null,
      };
    });
  });
  
  return events;
}

/**
 * Scrape detail akce
 */
async function scrapeEventDetail(page, url) {
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 10000 });
    
    const details = await page.evaluate(() => {
      const content = document.querySelector('.page-content');
      if (!content) return {};
      
      // Popis - obvykle první odstavec
      const descParagraphs = content.querySelectorAll('p');
      const description = Array.from(descParagraphs).map(p => p.textContent.trim()).filter(t => t).join('\n');
      
      // Informace z visible-print sekce
      const printSection = document.querySelector('.visible-print');
      if (!printSection) return { description };
      
      const text = printSection.textContent;
      
      // Extrahuj informace
      const venueMatch = text.match(/Místo konání:\s*([^\n]+)/);
      const organizerMatch = text.match(/Pořádá:\s*([^\n]+)/);
      const webMatch = text.match(/Web:\s*([^\n]+)/);
      const emailMatch = text.match(/Email:\s*([^\n]+)/);
      const phoneMatch = text.match(/Telefon:\s*([^\n]+)/);
      
      return {
        description,
        venueName: venueMatch?.[1]?.split(',')[0]?.trim(),
        address: venueMatch?.[1]?.trim(),
        organizerName: organizerMatch?.[1]?.trim(),
        organizerWeb: webMatch?.[1]?.trim(),
        organizerEmail: emailMatch?.[1]?.trim(),
        organizerPhone: phoneMatch?.[1]?.trim(),
      };
    });
    
    return details;
  } catch (error) {
    console.error(`Error scraping detail ${url}:`, error.message);
    return {};
  }
}

/**
 * Hlavní scraper funkce
 * @param {Object} source - Zdrojový objekt
 * @param {Number} maxPages - Maximální počet stránek k scrape (default 6 pro pokrytí ~4-6 týdnů, prevence timeoutu)
 */
export async function runTicScraper(source, maxPages = 6) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  
  let allEvents = [];
  let savedCount = 0;
  
  try {
    // Scrape prvních N stránek
    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const events = await scrapePage(page, pageNum);
      allEvents = allEvents.concat(events);
      
      if (events.length === 0) {
        break; // Žádné další akce
      }
      
      // Pauza mezi stránkami pro prevenci rate limitingu (2s)
      if (pageNum < maxPages) {
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    
    console.log(`Found ${allEvents.length} events, processing...`);
    
    // Zpracuj každou akci
    for (const event of allEvents) {
      try {
        if (!event.title || !event.datum) {
          continue;
        }
        
        // Parse datum
        const dateInfo = parseTicDate(event.datum);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping event with invalid date: ${event.title}`);
          continue;
        }
        
        // Přeskoč staré události (před dneškem)
        const now = new Date();
        if (dateInfo.startAt < now) {
          console.log(`Skipping past event: ${event.title} (${dateInfo.startAt.toISOString()})`);
          continue;
        }
        
        // Scrape detail pokud máme URL
        let details = {};
        if (event.detailUrl) {
          details = await scrapeEventDetail(page, event.detailUrl);
        }
        
        // Kategorie - vezmi první
        const primaryCategory = event.categories?.[0] || 'Ostatní akce';
        const category = mapCategory(primaryCategory);
        
        // Hash pro dedup
        const hash = eventHash(event.title, dateInfo.startAt, details.venueName || '');
        
        // Slug s unikátním suffixem
        const slug = generateSlug(event.title, dateInfo.startAt, hash);
        
        // Vytvoř nebo update event
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: details.description || event.title,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt,
          isAllDay: dateInfo.isAllDay,
          venueName: details.venueName,
          address: details.address,
          city: 'Havlíčkův Brod',
          imageUrl: event.imageUrl,
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
          organizerName: details.organizerName,
          organizerEmail: details.organizerEmail,
          organizerPhone: details.organizerPhone,
          organizerWeb: details.organizerWeb,
          hash,
          status: 'active',
        };
        
        // Upsert do DB
        const existingEvent = await Event.findOne({ hash });
        
        if (existingEvent) {
          // Update existing event (bez změny id)
          await Event.updateOne(
            { hash },
            { $set: { ...eventData, id: existingEvent.id } }
          );
        } else {
          // Create new event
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
