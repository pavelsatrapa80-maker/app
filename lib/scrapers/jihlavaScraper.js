import { chromium } from 'playwright';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z Jihlava.cz formátu
 * "3.4.2026" nebo "3.4.2026 19:30" nebo "3.4.2026 11:00, Jihlava"
 */
function parseJihlavaDate(dateString) {
  if (!dateString) return null;
  
  // Odstraň extra info (např. "Jihlava", místo)
  const cleaned = dateString.split(',')[0].trim();
  
  // Parse "3.4.2026 19:30" nebo "3.4.2026"
  const match = cleaned.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (!match) return null;
  
  const [, day, month, year, hour, minute] = match;
  
  // OPRAVA TIMEZONE: Použij createPragueDate místo new Date()
  const startAt = createPragueDate(
    parseInt(year),
    parseInt(month), // createPragueDate používá 1-12, ne 0-11
    parseInt(day),
    hour ? parseInt(hour) : 19,
    minute ? parseInt(minute) : 0
  );
  
  return { startAt, endAt: null, isAllDay: !hour };
}

/**
 * Kategorizace Jihlava akcí
 */
function categorizeJihlavaEvent(title) {
  const t = title.toLowerCase();
  
  if (t.includes('koncert') || t.includes('hudba') || t.includes('filharmonie')) return 'hudba';
  if (t.includes('divadlo') || t.includes('představení')) return 'divadlo';
  if (t.includes('sport') || t.includes('hokej') || t.includes('fotbal')) return 'sport';
  if (t.includes('dět') || t.includes('rodiny')) return 'pro-deti';
  if (t.includes('výstav') || t.includes('vernisáž')) return 'kultura';
  if (t.includes('workshop') || t.includes('kurz') || t.includes('přednáška')) return 'vzdělání';
  
  return 'ostatní';
}

/**
 * Hlavní scraper
 */
export async function runJihlavaScraper(source, maxPages = 3) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  let savedCount = 0;
  let allEvents = [];
  
  try {
    // Scrape každou stránku
    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const url = pageNum === 1 
        ? source.url 
        : `${source.url}&pocet=24&stranka=${pageNum}`;
      
      console.log(`Scraping ${url}...`);
      await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
      
      // Počkej na seznam akcí
      await page.waitForSelector('.dok ul.ui li', { timeout: 10000 });
      
      // Extrahuj akce
      const pageEvents = await page.$$eval('.dok ul.ui li', (items) => {
        return items.map(item => {
          const linkEl = item.querySelector('a');
          const strongEl = item.querySelector('strong');
          const text = item.textContent?.trim();
          
          // Najdi datum - je to text ve formátu "3.4.2026" nebo "3.4.2026 19:30"
          const dateMatch = text?.match(/(\d{1,2}\.\d{1,2}\.\d{4}(?:\s+\d{1,2}:\d{2})?)/);
          
          return {
            title: linkEl?.textContent?.trim(),
            detailUrl: linkEl?.href,
            dateLocation: dateMatch ? dateMatch[1] : strongEl?.textContent?.trim(),
            fullText: text,
          };
        });
      });
      
      allEvents = allEvents.concat(pageEvents);
      console.log(`Found ${pageEvents.length} events on page ${pageNum}`);
      
      if (pageEvents.length === 0) break;
    }
    
    console.log(`Processing ${allEvents.length} total events...`);
    
    // Zpracuj každou akci
    for (const event of allEvents) {
      try {
        if (!event.title || !event.dateLocation) {
          console.log(`Skipping event - missing data: title=${event.title}, date=${event.dateLocation}`);
          continue;
        }
        
        const dateInfo = parseJihlavaDate(event.dateLocation);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping event with invalid date: ${event.title} (${event.dateLocation})`);
          continue;
        }
        
        const category = categorizeJihlavaEvent(event.title);
        const hash = eventHash(event.title, dateInfo.startAt, 'Město Jihlava');
        const slug = generateSlug(event.title, dateInfo.startAt, hash);
        
        // Extrahuj místo z dateLocation
        const locationParts = event.dateLocation.split(',');
        const venueName = locationParts.length > 1 ? locationParts[1].trim() : null;
        
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: event.title,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt,
          isAllDay: dateInfo.isAllDay,
          venueName,
          city: 'Jihlava',
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
          organizerName: 'Město Jihlava',
          organizerWeb: 'https://www.jihlava.cz',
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
