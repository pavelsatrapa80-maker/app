import { chromium } from 'playwright';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId } from '../utils/eventUtils.js';

/**
 * Města a obce v kraji Vysočina
 */
const VYSOCINA_CITIES = new Set([
  // Okres Havlíčkův Brod
  'havlíčkův brod', 'havlickuv brod', 'golčův jeníkov', 'golcuv jenikov', 'chotěboř', 'chotebor',
  'humpolec', 'ledečnad sázavou', 'ledec nad sazavou', 'světlá nad sázavou', 'svetla nad sazavou',
  // Okres Jihlava
  'jihlava', 'telč', 'telc', 'třešť', 'trest', 'polná', 'polna', 'brtnice', 'kamenice nad lipou',
  // Okres Pelhřimov
  'pelhřimov', 'pelhrimov', 'pacov', 'červená řečice', 'cervena recice',
  // Okres Třebíč
  'třebíč', 'trebic', 'moravské budějovice', 'moravske budejovice', 'náměšť nad oslavou', 'namest nad oslavou',
  'velkémeziříčí', 'velke mezirici', 'jaroměřice nad rokytnou', 'jaromerice nad rokytnou',
  // Okres Žďár nad Sázavou
  'ždár nad sázavou', 'zdar nad sazavou', 'bystřice nad pernštejnem', 'bystrice nad pernstejnem',
  'nové město na moravě', 'nove mesto na morave', 'velká bíteš', 'velka bites'
]);

/**
 * Normalizuj název města pro porovnání
 */
function normalizeCity(city) {
  return city.toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // odstraň diakritiku
    .trim();
}

/**
 * Zjisti jestli město patří do Vysočiny
 */
function isVysocinaCity(city) {
  if (!city) return false;
  const normalized = normalizeCity(city);
  return VYSOCINA_CITIES.has(normalized);
}

/**
 * Parse datum z formátu "4 Dub" nebo "5 - 21 Dub"
 */
function parseBezeckyZavodDate(dateText) {
  if (!dateText) return null;
  
  // Odstraň mezery a zpracuj
  const text = dateText.trim();
  
  // Měsíce
  const monthMap = {
    'led': 0, 'úno': 1, 'bře': 2, 'dub': 3, 'kvě': 4, 'čvn': 5,
    'čvc': 6, 'srp': 7, 'zář': 8, 'říj': 9, 'lis': 10, 'pro': 11
  };
  
  // Formát "4 Dub" nebo "4 - 21 Dub"
  const match = text.match(/(\d{1,2})(?:\s*-\s*(\d{1,2}))?\s+(\w+)/);
  if (!match) return null;
  
  const [, startDay, endDay, monthAbbr] = match;
  const month = monthMap[monthAbbr.toLowerCase()];
  
  if (month === undefined) return null;
  
  // Dynamicky určit rok - pokud je měsíc v minulosti, použij příští rok
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  
  // Pokud je měsíc události dříve než aktuální měsíc, je to příští rok
  let year = currentYear;
  if (month < currentMonth || (month === currentMonth && parseInt(startDay) < now.getDate())) {
    year = currentYear + 1;
  }
  
  const startAt = new Date(year, month, parseInt(startDay), 10, 0, 0, 0);
  
  let endAt = null;
  if (endDay) {
    endAt = new Date(year, month, parseInt(endDay), 18, 0, 0, 0);
  }
  
  return { startAt, endAt, isAllDay: false };
}

/**
 * Hlavní scraper pro běžecké závody Vysočina
 */
export async function runBezeckyZavodScraper(source) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  let savedCount = 0;
  
  try {
    // Scrape několik stránek termínovky - zvýšeno na 10 stránek pro pokrytí 4 měsíců
    const allEvents = [];
    
    // Datum pro filtrování - aktuální datum až +4 měsíce
    const now = new Date();
    const fourMonthsLater = new Date(now);
    fourMonthsLater.setMonth(fourMonthsLater.getMonth() + 4);
    
    console.log(`Scraping events from ${now.toISOString()} to ${fourMonthsLater.toISOString()}`);
    
    for (let pageNum = 1; pageNum <= 10; pageNum++) {
      const url = pageNum === 1 
        ? 'https://www.bezeckyzavod.cz/zavody/'
        : `https://www.bezeckyzavod.cz/zavody/?strana=${pageNum}`;
      
      console.log(`Scraping page ${pageNum}: ${url}`);
      
      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: 60000
      });
      
      await page.waitForTimeout(1500);
      
      // Extrahuj události z tabulky
      const pageEvents = await page.evaluate(() => {
        const items = [];
        
        // Najdi všechny řádky v tabulce
        const rows = document.querySelectorAll('table tr');
        
        rows.forEach(row => {
          const cells = row.querySelectorAll('td');
          if (cells.length < 3) return;
          
          // První buňka: datum
          const dateText = cells[0].textContent.trim();
          
          // Druhá buňka: název a odkaz
          const titleLink = cells[1].querySelector('a');
          if (!titleLink) return;
          
          const title = titleLink.textContent.trim();
          const detailUrl = titleLink.href;
          
          // Třetí buňka: město
          const city = cells[2].textContent.trim();
          
          items.push({
            title,
            city,
            dateText,
            detailUrl
          });
        });
        
        return items;
      });
      
      allEvents.push(...pageEvents);
      
      // Přestávka mezi stránkami
      await page.waitForTimeout(1000);
    }
    
    console.log(`Found ${allEvents.length} total running events`);
    
    // Filtruj pouze události z Vysočiny
    const vysocinEvents = allEvents.filter(event => isVysocinaCity(event.city));
    
    console.log(`Filtered to ${vysocinEvents.length} events from Vysočina`);
    
    // Použijeme now a fourMonthsLater definované výše (řádky 106-108)
    
    for (const event of vysocinEvents) {
      try {
        if (!event.title || !event.dateText || !event.city) continue;
        
        // Parse datum
        const dateInfo = parseBezeckyZavodDate(event.dateText);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping event with invalid date: ${event.title} (${event.dateText})`);
          continue;
        }
        
        // Přeskoč staré události (před dneškem)
        if (dateInfo.startAt < now) {
          console.log(`Skipping past event: ${event.title} (${dateInfo.startAt.toISOString()})`);
          continue;
        }
        
        // Přeskoč události více než 4 měsíce dopředu
        if (dateInfo.startAt > fourMonthsLater) {
          console.log(`Skipping event too far in future: ${event.title} (${dateInfo.startAt.toISOString()})`);
          continue;
        }
        
        const hash = eventHash(event.title, dateInfo.startAt, event.city);
        const slug = generateSlug(event.title, dateInfo.startAt, hash);
        
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: `Běžecký závod ${event.title}`,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt,
          isAllDay: dateInfo.isAllDay,
          city: event.city,
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category: 'sport', // Všechny jsou běžecké závody = sport
          organizerName: 'Běžecký závod.cz',
          organizerWeb: 'https://www.bezeckyzavod.cz',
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
        console.log(`Saved: ${event.title} (${event.city})`);
        
      } catch (error) {
        console.error(`Error processing event ${event.title}:`, error.message);
      }
    }
    
  } catch (error) {
    console.error('Error in běžecký závod scraper:', error.message);
    throw error;
  } finally {
    await browser.close();
  }
  
  return savedCount;
}
