import { chromium } from 'playwright';
import { parse, isValid } from 'date-fns';
import { cs } from 'date-fns/locale';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, mapCategory } from '../utils/eventUtils.js';

/**
 * Parse datum z KudyZNudy formátu
 * Formáty: "28. 3. - 10. 5." nebo "18. 4." (jednodenní)
 */
function parseKznDate(dateText, currentYear = 2026) {
  const cleanDate = dateText.trim();
  
  // Rozsah datumů: "28. 3. - 10. 5."
  const rangeMatch = cleanDate.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*-\s*(\d{1,2})\.\s*(\d{1,2})\./);
  if (rangeMatch) {
    const [, startDay, startMonth, endDay, endMonth] = rangeMatch;
    const startAt = new Date(currentYear, parseInt(startMonth) - 1, parseInt(startDay), 0, 0);
    const endAt = new Date(currentYear, parseInt(endMonth) - 1, parseInt(endDay), 23, 59);
    return { startAt, endAt, isAllDay: true };
  }
  
  // Jednodenní: "18. 4."
  const singleMatch = cleanDate.match(/(\d{1,2})\.\s*(\d{1,2})\./);
  if (singleMatch) {
    const [, day, month] = singleMatch;
    const startAt = new Date(currentYear, parseInt(month) - 1, parseInt(day), 0, 0);
    return { startAt, endAt: null, isAllDay: true };
  }
  
  return null;
}

/**
 * Mapování KZN kategorií na naše
 */
function mapKznCategory(kznUrl) {
  const categoryMap = {
    'festivaly': 'kultura',
    'hudebni-a-divadelni-akce': 'hudba',
    'vystavy': 'kultura',
    'spolecenske-akce': 'komunita',
    'akce-pro-deti': 'pro-deti',
    'sportovni-akce': 'sport',
    'lidova-remesla-a-trhy': 'komunita',
    'gastronomicke-akce': 'gastro',
    'historicke-a-vojenske-akce': 'kultura',
    'priroda-a-ekologie': 'ostatní',
    'komentovane-prohlidky': 'kultura',
    'kurzy-a-workshopy': 'vzdělání',
  };
  
  for (const [key, value] of Object.entries(categoryMap)) {
    if (kznUrl.includes(key)) {
      return value;
    }
  }
  
  return 'ostatní';
}

/**
 * Scrape hlavní stránky
 */
async function scrapePage(page) {
  console.log('Scraping KudyZNudy.cz Havlíčkobrodsko...');
  
  await page.goto('https://www.kudyznudy.cz/kalendar-akci/kraj-vysocina/havlickobrodsko', {
    waitUntil: 'networkidle',
    timeout: 30000
  });
  
  // Počkej na události
  await page.waitForSelector('.items-list.events-box .item', { timeout: 10000 });
  
  // Extrahuj všechny akce
  const events = await page.$$eval('.items-list.events-box .item:not(.item-gap)', (items) => {
    return items.map(item => {
      const titleEl = item.querySelector('h3 a span[itemprop="name"]');
      const dateEl = item.querySelector('.circle-date');
      const locationEl = item.querySelector('.location span[itemprop="name"]');
      const imageEl = item.querySelector('.image img');
      const linkEl = item.querySelector('h3 a');
      
      return {
        title: titleEl?.textContent?.trim(),
        dateText: dateEl?.textContent?.trim(),
        location: locationEl?.textContent?.trim(),
        imageUrl: imageEl?.src,
        detailUrl: linkEl?.href,
      };
    });
  });
  
  console.log(`Found ${events.length} events on main page`);
  return events.filter(e => e.title && e.dateText);
}

/**
 * Scrape detail akce
 */
async function scrapeEventDetail(page, url) {
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 15000 });
    
    const details = await page.evaluate(() => {
      // Popis
      const descriptionEl = document.querySelector('.event-description, .perex, .article-text');
      const description = descriptionEl?.textContent?.trim();
      
      // Datum a čas (přesnější info pokud je)
      const dateTimeEl = document.querySelector('.event-date, time');
      const dateTime = dateTimeEl?.textContent?.trim();
      
      // Místo konání
      const venueEl = document.querySelector('.event-place, .place-name, [itemprop="location"]');
      const venueName = venueEl?.textContent?.trim();
      
      // Vstupné
      const priceEl = document.querySelector('.event-price, .price');
      const priceText = priceEl?.textContent?.trim();
      
      // Kontakt
      const contactEl = document.querySelector('.event-contact, .contact');
      const contact = contactEl?.textContent?.trim();
      
      return {
        description,
        dateTime,
        venueName,
        priceText,
        contact,
      };
    });
    
    return details;
  } catch (error) {
    console.error(`Error scraping detail ${url}:`, error.message);
    return {};
  }
}

/**
 * Hlavní scraper funkce pro KudyZNudy.cz
 */
export async function runKudyznudyScraper(source) {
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
        const dateInfo = parseKznDate(event.dateText);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping event with invalid date: ${event.title} (${event.dateText})`);
          continue;
        }
        
        // Scrape detail (volitelné - můžeme přeskočit pro rychlost)
        let details = {};
        if (event.detailUrl) {
          details = await scrapeEventDetail(page, event.detailUrl);
        }
        
        // Určit kategorii z URL
        const category = mapKznCategory(event.detailUrl || '');
        
        // Vytáhnout město z lokace
        const locationParts = event.location?.split(',') || [];
        const venueName = locationParts[0]?.trim();
        const city = locationParts.length > 1 ? locationParts[1]?.trim() : 'Havlíčkův Brod';
        
        // Hash pro dedup
        const hash = eventHash(event.title, dateInfo.startAt, venueName || '');
        
        // Slug s unikátním suffixem
        const slug = generateSlug(event.title, dateInfo.startAt, hash);
        
        // Vytvoř event data
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: details.description || event.title,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt,
          isAllDay: dateInfo.isAllDay,
          venueName: details.venueName || venueName,
          address: event.location,
          city: city,
          imageUrl: event.imageUrl,
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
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
