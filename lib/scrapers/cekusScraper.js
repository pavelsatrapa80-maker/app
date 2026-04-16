import { chromium } from 'playwright';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Detekuje kategorii z názvu akce
 */
function detectCategory(title) {
  const text = title.toLowerCase();
  
  if (text.match(/film|kino|promít|projekc|galaktick/i)) return 'film';
  if (text.match(/divadl|předsta|scén|drama/i)) return 'divadlo';
  if (text.match(/koncert|kapel|hudeb|band|zpěv|apollo/i)) return 'hudba';
  if (text.match(/výstav|galerie|vernisáž/i)) return 'vystavy';
  if (text.match(/workshop|seminář|přednáška|klub/i)) return 'vzdelavani';
  if (text.match(/čarodějnic|akce pro/i)) return 'ostatni';
  
  return 'film'; // Default: většina akcí v CEKUS je kino
}

/**
 * Parse českého data z formátu "16 Dub" + rok
 */
function parseCzechDate(dayStr, monthStr, timeStr, currentYear) {
  const months = {
    'led': 1, 'úno': 2, 'bře': 3, 'dub': 4, 'kvě': 5, 'čer': 6,
    'čvc': 7, 'srp': 8, 'zář': 9, 'říj': 10, 'lis': 11, 'pro': 12
  };
  
  const day = parseInt(dayStr);
  const month = months[monthStr.toLowerCase()];
  
  if (!day || !month) return null;
  
  // Parse čas "19:00"
  let hour = 19, minute = 0;
  if (timeStr) {
    const timeParts = timeStr.split(':');
    hour = parseInt(timeParts[0]) || 19;
    minute = parseInt(timeParts[1]) || 0;
  }
  
  return createPragueDate(currentYear, month, day, hour, minute);
}

/**
 * Scraper pro CEKUS Chotěboř (HTML scraper)
 */
export async function runCekusScraper(source) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  let savedCount = 0;
  
  try {
    console.log(`📡 Fetching events from ${source.url}`);
    await page.goto(source.url, { waitUntil: 'networkidle', timeout: 30000 });
    
    // Počkej na načtení událostí
    await page.waitForSelector('.post.lsvr_event', { timeout: 10000 });
    
    const events = await page.$$eval('.post.lsvr_event', (items) => {
      return items.map(item => {
        const titleEl = item.querySelector('.post__title a');
        const dayEl = item.querySelector('.post__date-day');
        const monthEl = item.querySelector('.post__date-month');
        const timeEl = item.querySelector('.post__meta-time');
        const venueEl = item.querySelector('.post__location-name');
        const linkEl = item.querySelector('.post__title a');
        
        return {
          title: titleEl?.textContent?.trim(),
          day: dayEl?.textContent?.trim(),
          month: monthEl?.textContent?.trim(),
          time: timeEl?.textContent?.trim(),
          venue: venueEl?.textContent?.trim(),
          detailUrl: linkEl?.href,
        };
      });
    });
    
    console.log(`Found ${events.length} events from CEKUS`);
    
    const currentYear = new Date().getFullYear();
    
    for (const event of events) {
      try {
        if (!event.title || !event.day || !event.month) continue;
        
        const startAt = parseCzechDate(event.day, event.month, event.time, currentYear);
        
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
        endAt.setHours(23, 59, 0, 0);
        
        const venueName = event.venue || 'CEKUS Chotěboř';
        const hash = eventHash(event.title, startAt, venueName);
        const slug = generateSlug(event.title, startAt, hash);
        
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: `${event.title} v ${venueName}`,
          startAt,
          endAt,
          isAllDay: false,
          venueName,
          address: 'Strojírenská 1426, 583 01 Chotěboř',
          city: 'Chotěboř',
          imageUrl: null, // Můžeme přidat později
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
          organizerName: 'CEKUS - Centrum kultury a sportu',
          organizerWeb: 'https://www.cekus.eu',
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
    console.error('Error in CEKUS scraper:', error.message);
    throw error;
  } finally {
    await browser.close();
  }
  
  return savedCount;
}
