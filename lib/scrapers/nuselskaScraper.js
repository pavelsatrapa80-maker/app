import { chromium } from 'playwright';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Detekuje kategorii z názvu programu
 */
function detectCategory(title) {
  const text = title.toLowerCase();
  
  // 3D filmy
  if (text.match(/3d|film|kino|titáni|dinosaur|útes/i)) return 'film';
  
  // Pozorování
  if (text.match(/pozorování|dalekohled|obloha/i)) return 'ostatni';
  
  // Default: Planetární programy a astronomie = vzdělávání
  return 'vzdelavani';
}

/**
 * Parse data z formátu "17. 4." + rok
 */
function parseNuselDate(dateStr, timeStr, year) {
  // Formát: "17. 4."
  const match = dateStr.match(/(\d{1,2})\.\s*(\d{1,2})\./);
  
  if (!match) return null;
  
  const day = parseInt(match[1]);
  const month = parseInt(match[2]);
  
  // Parse čas "15:00"
  let hour = 19, minute = 0;
  if (timeStr) {
    const timeParts = timeStr.split(':');
    hour = parseInt(timeParts[0]) || 19;
    minute = parseInt(timeParts[1]) || 0;
  }
  
  return createPragueDate(year, month, day, hour, minute);
}

/**
 * Scrape jednoho měsíce
 */
async function scrapeMonth(page, year, month) {
  const url = `https://www.centrumnuselska.cz/kalendar?rok=${year}&mesic=${month}`;
  console.log(`📅 Fetching calendar: ${url}`);
  
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    
    // Počkej na nadpis nebo tabulku
    await page.waitForSelector('h3, table', { timeout: 10000 });
    
    const events = await page.$$eval('table tr', (rows) => {
      return rows.map(row => {
        const cells = row.querySelectorAll('td');
        if (cells.length < 4) return null;
        
        const dayOfWeek = cells[0]?.textContent?.trim();
        const date = cells[1]?.textContent?.trim();
        const time = cells[2]?.textContent?.trim();
        const titleLink = cells[3]?.querySelector('a');
        const title = titleLink?.textContent?.trim();
        const detailUrl = titleLink?.href;
        
        return {
          dayOfWeek,
          date,
          time,
          title,
          detailUrl
        };
      }).filter(e => e !== null && e.title);
    });
    
    console.log(`   Found ${events.length} events in ${month}/${year}`);
    return events;
  } catch (error) {
    console.log(`   ⚠️  No events found in ${month}/${year}: ${error.message}`);
    return [];
  }
}

/**
 * Scraper pro Centrum Nuselská Havlíčkův Brod
 */
export async function runNuselskaScraper(source) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  let savedCount = 0;
  
  try {
    console.log(`📡 Starting Centrum Nuselská scraper`);
    
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // 1-12
    const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
    const nextMonthYear = currentMonth === 12 ? currentYear + 1 : currentYear;
    
    // Scrape aktuální měsíc
    const currentEvents = await scrapeMonth(page, currentYear, currentMonth);
    
    // Scrape následující měsíc
    const nextEvents = await scrapeMonth(page, nextMonthYear, nextMonth);
    
    const allEvents = [...currentEvents, ...nextEvents];
    console.log(`Total events found: ${allEvents.length}`);
    
    for (const event of allEvents) {
      try {
        if (!event.title || !event.date || !event.time) continue;
        
        // Zjisti rok z data (pokud je leden a teď je prosinec, je to příští rok)
        const dateMatch = event.date.match(/\d{1,2}\.\s*(\d{1,2})\./);
        const eventMonth = dateMatch ? parseInt(dateMatch[1]) : currentMonth;
        const eventYear = (currentMonth === 12 && eventMonth === 1) ? currentYear + 1 : currentYear;
        
        const startAt = parseNuselDate(event.date, event.time, eventYear);
        
        if (!startAt || isNaN(startAt.getTime())) {
          console.log(`⚠️  Invalid date for: ${event.title}`);
          continue;
        }
        
        // Přeskoč staré eventy
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        if (startAt < yesterday) {
          continue;
        }
        
        const category = detectCategory(event.title);
        const endAt = new Date(startAt);
        endAt.setHours(endAt.getHours() + 2); // Průměrná délka programu 1-2h
        
        const venueName = 'Centrum Nuselská - Planetárium';
        const hash = eventHash(event.title, startAt, venueName);
        const slug = generateSlug(event.title, startAt, hash);
        
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: `${event.title} v planetáriu Centrum Nuselská`,
          startAt,
          endAt,
          isAllDay: false,
          venueName,
          address: 'Nuselská 3114, 580 01 Havlíčkův Brod',
          city: 'Havlíčkův Brod',
          imageUrl: null,
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
          organizerName: 'Centrum Nuselská - Přírodovědné centrum a planetárium',
          organizerWeb: 'https://www.centrumnuselska.cz',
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
        console.log(`✅ Saved: ${event.title} (${category}, ${startAt.toLocaleDateString('cs-CZ')})`);
        
      } catch (error) {
        console.error(`Error processing event "${event.title}":`, error.message);
      }
    }
    
  } catch (error) {
    console.error('Error in Nuselská scraper:', error.message);
    throw error;
  } finally {
    await browser.close();
  }
  
  return savedCount;
}
