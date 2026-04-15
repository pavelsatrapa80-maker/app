import { chromium } from 'playwright';
import { parse, isValid } from 'date-fns';
import { cs } from 'date-fns/locale';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z DKO formátu
 * Formát: "úterý 7. 4. 2026"
 */
function parseDkoDate(dateString, timeString) {
  if (!dateString) return null;
  
  const cleanDate = dateString.trim();
  
  // Formát: "úterý 7. 4. 2026" (den v týdnu je ignorován)
  const match = cleanDate.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
  if (!match) return null;
  
  const [, day, month, year] = match;
  
  // Parse čas pokud existuje
  let hour = 19;
  let minute = 0;
  
  if (timeString) {
    const timeMatch = timeString.match(/(\d{1,2}):(\d{2})/);
    if (timeMatch) {
      hour = parseInt(timeMatch[1]);
      minute = parseInt(timeMatch[2]);
    }
  }
  
  // OPRAVA TIMEZONE: Použij createPragueDate
  const startAt = createPragueDate(parseInt(year), parseInt(month), parseInt(day), hour, minute);
  return { startAt, endAt: null, isAllDay: false };
}

/**
 * Mapování DKO kategorií na naše
 */
function mapDkoCategory(dkoCategory) {
  const categoryMap = {
    'Divadlo': 'divadlo',
    'Koncerty': 'hudba',
    'Malá scéna': 'kultura',
    'Festivaly': 'kultura',
    'Zábava': 'zabava',
    'Pro děti': 'pro-deti',
    'Přednášky': 'vzdělání',
    'Muzikál': 'kultura',
    'Plesy': 'plesy',
  };
  
  return categoryMap[dkoCategory] || 'ostatní';
}

/**
 * Scrape hlavní stránky
 */
async function scrapePage(page) {
  console.log('Scraping DKO Jihlava...');
  
  await page.goto('https://www.dko.cz/program', {
    waitUntil: 'networkidle',
    timeout: 30000
  });
  
  // Počkej na události
  await page.waitForSelector('.program-tile-block', { timeout: 10000 });
  
  // Extrahuj všechny akce
  const events = await page.$$eval('.program-tile-block', (items) => {
    return items.map(item => {
      const dateEl = item.querySelector('.date');
      const placeEl = item.querySelector('.place');
      const titleEl = item.querySelector('.title a');
      const imageEl = item.querySelector('.image img');
      
      return {
        dateText: dateEl?.textContent?.trim(),
        placeText: placeEl?.textContent?.trim(),
        title: titleEl?.textContent?.trim(),
        detailUrl: titleEl?.href,
        imageUrl: imageEl?.src,
      };
    });
  });
  
  console.log(`Found ${events.length} events on main page`);
  return events.filter(e => e.title && e.dateText);
}

/**
 * Hlavní scraper funkce pro DKO
 */
export async function runDkoScraper(source) {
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
        
        // Ignoruj zrušené akce
        if (event.title.toUpperCase().includes('ZRUŠENO')) {
          console.log(`Skipping cancelled event: ${event.title}`);
          continue;
        }
        
        // Parse datum a čas
        const dateInfo = parseDkoDate(event.dateText, event.placeText);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping event with invalid date: ${event.title} (${event.dateText})`);
          continue;
        }
        
        // Extrahuj místo konání z placeText (např. "divadelní sál v 19:00")
        let venueName = 'DKO Jihlava';
        if (event.placeText) {
          const venueMatch = event.placeText.match(/^([^v]+)/);
          if (venueMatch) {
            venueName = `DKO Jihlava - ${venueMatch[1].trim()}`;
          }
        }
        
        // Určit kategorii - zatím nastavím jako kultura, později by se dalo scrape detail stránky
        let category = 'kultura';
        
        // Jednoduchá detekce kategorie z názvu
        const title = event.title.toLowerCase();
        if (title.includes('divadlo') || title.includes('komedie')) category = 'divadlo';
        else if (title.includes('koncert') || title.includes('hudba') || title.includes('band')) category = 'hudba';
        else if (title.includes('děti') || title.includes('dětsk')) category = 'pro-deti';
        else if (title.includes('muzikál')) category = 'kultura';
        else if (title.includes('ples')) category = 'plesy';
        else if (title.includes('zábav') || title.includes('show')) category = 'zabava';
        else if (title.includes('přednáš') || title.includes('workshop')) category = 'vzdělání';
        
        // Hash pro dedup
        const hash = eventHash(event.title, dateInfo.startAt, venueName);
        
        // Slug s unikátním suffixem pro prevenci kolizí
        const slug = generateSlug(event.title, dateInfo.startAt, hash);
        
        // Vytvoř event data
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: event.title, // DKO nemá popis na hlavní stránce
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt,
          isAllDay: dateInfo.isAllDay,
          venueName,
          address: 'Komenského 22, 586 01 Jihlava',
          city: 'Jihlava',
          imageUrl: event.imageUrl,
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
          organizerName: 'Dům kultury Otto Jihlava',
          organizerEmail: 'info@dko.cz',
          organizerPhone: '+420 567 167 700',
          organizerWeb: 'https://www.dko.cz',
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
