import { chromium } from 'playwright';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse HMA datum - formát "2. 4. 2026 - 2. 4. 2026"
 */
function parseHmaDate(dateText, timeText) {
  if (!dateText) return null;
  
  const cleanDate = dateText.trim();
  
  // Rozsah: "2. 4. 2026  - 2. 4. 2026"
  const rangeMatch = cleanDate.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s*-\s*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
  if (rangeMatch) {
    const [, startDay, startMonth, startYear, endDay, endMonth, endYear] = rangeMatch;
    
    // Parse čas
    let hour = 19, minute = 0;
    if (timeText) {
      const timeMatch = timeText.match(/(\d{1,2}):(\d{2})/);
      if (timeMatch) {
        hour = parseInt(timeMatch[1]);
        minute = parseInt(timeMatch[2]);
      }
    }
    
    // OPRAVA TIMEZONE: Použij createPragueDate
    const startAt = createPragueDate(parseInt(startYear), parseInt(startMonth), parseInt(startDay), hour, minute);
    const endAt = createPragueDate(parseInt(endYear), parseInt(endMonth), parseInt(endDay), 23, 59);
    return { startAt, endAt, isAllDay: false };
  }
  
  return null;
}

/**
 * HMA kategorie
 */
function mapHmaCategory(url) {
  if (url.includes('hokej')) return 'sport';
  if (url.includes('koncert')) return 'hudba';
  if (url.includes('pro-rodice')) return 'pro-deti';
  return 'sport'; // HMA je primárně sportovní aréna
}

/**
 * Scraper
 */
export async function runHmaScraper(source) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  let savedCount = 0;
  
  try {
    await page.goto(source.url, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('.program-item', { timeout: 10000 });
    
    const events = await page.$$eval('.program-item', (items) => {
      return items.map(item => {
        const titleEl = item.querySelector('h3 a');
        const dateEl = item.querySelector('.program-item-date strong');
        const timeEl = item.querySelector('.termin-cas');
        const imageEl = item.querySelector('img');
        const linkEl = item.querySelector('h3 a');
        
        return {
          title: titleEl?.textContent?.trim(),
          dateText: dateEl?.textContent?.trim(),
          timeText: timeEl?.textContent?.trim(),
          imageUrl: imageEl?.src,
          detailUrl: linkEl?.href,
        };
      });
    });
    
    console.log(`Found ${events.length} events from HMA`);
    
    for (const event of events) {
      try {
        if (!event.title || !event.dateText) continue;
        
        const dateInfo = parseHmaDate(event.dateText, event.timeText);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          continue;
        }
        
        const category = mapHmaCategory(event.detailUrl || '');
        const hash = eventHash(event.title, dateInfo.startAt, 'Horácká aréna');
        const slug = generateSlug(event.title, dateInfo.startAt, hash);
        
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: event.title,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt,
          isAllDay: dateInfo.isAllDay,
          venueName: 'Horácká multifunkční aréna',
          address: 'U Horek 3549/2a, 586 01 Jihlava',
          city: 'Jihlava',
          imageUrl: event.imageUrl,
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
          organizerName: 'Horácká multifunkční aréna',
          organizerWeb: 'https://www.hma.cz',
          hash,
          status: 'active',
        };
        
        const existingEvent = await Event.findOne({ hash });
        
        if (existingEvent) {
          await Event.updateOne({ hash }, { $set: { ...eventData, id: existingEvent.id } });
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
