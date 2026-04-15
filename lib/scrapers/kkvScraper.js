import { chromium } from 'playwright';
import { parse, isValid } from 'date-fns';
import { cs } from 'date-fns/locale';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z Krajské knihovny formátu
 * Formát: "1. 4. 2026 - 30. 6. 2026" nebo "8. 4. 2026"
 */
function parseKkvDate(dateString) {
  if (!dateString) return null;
  
  const cleanDate = dateString.trim();
  
  // Rozsah: "1. 4. 2026 - 30. 6. 2026"
  const rangeMatch = cleanDate.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s*-\s*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
  if (rangeMatch) {
    const [, startDay, startMonth, startYear, endDay, endMonth, endYear] = rangeMatch;
    const startAt = createPragueDate(startYear, parseInt(startMonth), parseInt(startDay), 0, 0);
    const endAt = createPragueDate(endYear, parseInt(endMonth), parseInt(endDay), 23, 59);
    return { startAt, endAt, isAllDay: true };
  }
  
  // Jednodenní: "8. 4. 2026"
  const singleMatch = cleanDate.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
  if (singleMatch) {
    const [, day, month, year] = singleMatch;
    const startAt = createPragueDate(year, parseInt(month), parseInt(day), 0, 0);
    return { startAt, endAt: null, isAllDay: true };
  }
  
  return null;
}

/**
 * Scrape hlavní stránky
 */
async function scrapePage(page) {
  console.log('Scraping Krajská knihovna Vysočiny...');
  
  await page.goto('https://www.kkvysociny.cz/kalendar-akci', {
    waitUntil: 'networkidle',
    timeout: 30000
  });
  
  // Počkej na události
  await page.waitForSelector('.da-content-events-certain', { timeout: 10000 });
  
  // Extrahuj všechny akce
  const events = await page.$$eval('.da-content-events-certain', (items) => {
    return items.map(item => {
      const titleEl = item.querySelector('h3 a');
      const dateEl = item.querySelector('.da-certain-dates span');
      const descEl = item.querySelector('.da-certain-content p');
      const detailLink = item.querySelector('.da-certain-detail a');
      
      // Datum může být v span elementech nebo ve formátu rozsahu
      let dateText = '';
      const dateSpans = item.querySelectorAll('.da-certain-dates span');
      if (dateSpans.length >= 2) {
        dateText = `${dateSpans[0].textContent.trim()} - ${dateSpans[1].textContent.trim()}`;
      } else if (dateSpans.length === 1) {
        dateText = dateSpans[0].textContent.trim();
      }
      
      return {
        title: titleEl?.textContent?.trim(),
        dateText: dateText,
        description: descEl?.textContent?.trim(),
        detailUrl: detailLink?.href,
      };
    });
  });
  
  console.log(`Found ${events.length} events on main page`);
  return events.filter(e => e.title && e.dateText);
}

/**
 * Hlavní scraper funkce pro Krajskou knihovnu Vysočiny
 */
export async function runKkvScraper(source) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  
  let savedCount = 0;
  
  try {
    // Scrape hlavní stránku
    const events = await scrapePage(page);
    
    console.log(`Processing ${events.length} events...`);
    
    // Zpracuj každou akci
    for (const event of events) {
      try {
        if (!event.title || !event.dateText) {
          continue;
        }
        
        // Parse datum
        const dateInfo = parseKkvDate(event.dateText);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping event with invalid date: ${event.title} (${event.dateText})`);
          continue;
        }
        
        // Určit kategorii - knihovna akce jsou většinou vzdělávání nebo kultura
        let category = 'vzd ělání';
        if (event.title.toLowerCase().includes('výstav')) category = 'kultura';
        if (event.title.toLowerCase().includes('děti') || event.title.toLowerCase().includes('dětsk')) category = 'pro-deti';
        if (event.title.toLowerCase().includes('čten')) category = 'kultura';
        
        // Hash pro dedup
        const hash = eventHash(event.title, dateInfo.startAt, 'Krajská knihovna Vysočiny');
        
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
          venueName: 'Krajská knihovna Vysočiny',
          address: 'Žižkova 4344, 580 01 Havlíčkův Brod',
          city: 'Havlíčkův Brod',
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
          organizerName: 'Krajská knihovna Vysočiny',
          organizerEmail: 'knihovna@kkvysociny.cz',
          organizerPhone: '+420 569 400 499',
          organizerWeb: 'https://www.kkvysociny.cz',
          price: 0, // Knihovní akce jsou obvykle zdarma
          hash,
          status: 'active',
        };
        
        // Upsert do DB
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
