import { chromium } from 'playwright';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId } from '../utils/eventUtils.js';

/**
 * Parse datum z InfoHumpolec formátu
 * Formát: "Pátek 06.03.2026" nebo "Pátek 03.04.2026 - Středa 29.04.2026"
 */
function parseHumpolecDate(dateCell) {
  if (!dateCell) return null;
  
  const text = dateCell.replace(/\s+/g, ' ').trim();
  
  // Hledej start datum "DenVTýdnu DD.MM.RRRR"
  const startMatch = text.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  if (!startMatch) return null;
  
  const [, startDay, startMonth, startYear] = startMatch;
  
  // Zkontroluj časový údaj (např. "13:30")
  const timeMatch = text.match(/(\d{1,2}):(\d{2})/);
  let hour = 19;
  let minute = 0;
  let isAllDay = true;
  
  if (timeMatch) {
    hour = parseInt(timeMatch[1]);
    minute = parseInt(timeMatch[2]);
    isAllDay = false;
  }
  
  const startAt = new Date(startYear, parseInt(startMonth) - 1, parseInt(startDay), hour, minute);
  
  // Hledej end datum (pokud je rozsah)
  const endMatch = text.match(/-[^\d]*(\d{2})\.(\d{2})\.(\d{4})/);
  let endAt = null;
  
  if (endMatch) {
    const [, endDay, endMonth, endYear] = endMatch;
    endAt = new Date(endYear, parseInt(endMonth) - 1, parseInt(endDay), 23, 59);
  }
  
  return { startAt, endAt, isAllDay };
}

/**
 * Kategorizace Humpolec akcí
 */
function categorizeHumpolecEvent(title, description) {
  const t = (title + ' ' + description).toLowerCase();
  
  if (t.includes('koncert') || t.includes('hudba') || t.includes('kapela') || t.includes('jazz')) return 'hudba';
  if (t.includes('divadlo') || t.includes('představení') || t.includes('komedie')) return 'divadlo';
  if (t.includes('sport') || t.includes('závod') || t.includes('autokros') || t.includes('hokej') || t.includes('fotbal')) return 'sport';
  if (t.includes('dět') || t.includes('rodiny') || t.includes('dětsk')) return 'pro-deti';
  if (t.includes('výstav') || t.includes('vernisáž') || t.includes('galerie') || t.includes('obrazy')) return 'kultura';
  if (t.includes('přednáška') || t.includes('workshop') || t.includes('kurz')) return 'vzdělání';
  if (t.includes('trhy') || t.includes('jarmark') || t.includes('festival')) return 'komunita';
  if (t.includes('kino') || t.includes('film')) return 'kultura';
  if (t.includes('velikonoc') || t.includes('vánoce')) return 'komunita';
  
  return 'ostatní';
}

/**
 * Hlavní scraper pro InfoHumpolec
 * Strategie: Scrape hlavní stránku /akce/ kde jsou všechny nadcházející události
 */
export async function runHumpolecScraper(source) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  let savedCount = 0;
  
  try {
    // Načti hlavní stránku akcí (bez parametru datum zobrazuje všechny budoucí akce)
    await page.goto('https://infohumpolec.cz/infocentrum/akce/', {
      waitUntil: 'domcontentloaded',
      timeout: 60000
    });
    
    // Počkej na obsah stránky
    await page.waitForTimeout(2000);
    
    // Extrahuj všechny události - každá událost má obrázek, nadpis h4, datum v tabulce
    const events = await page.evaluate(() => {
      const items = [];
      
      // Najdi všechny elementy které obsahují událost (rozpoznat podle toho, že mají odkaz na /akce/...)
      const links = document.querySelectorAll('a[href*="/akce/"]');
      
      links.forEach(link => {
        const href = link.href;
        
        // Přeskoč odkazy na kalendář a jiné navigační odkazy
        if (href.includes('?datum=') || href === 'https://infohumpolec.cz/infocentrum/akce/') {
          return;
        }
        
        // Najdi nadřazený kontejner události
        let container = link;
        for (let i = 0; i < 5; i++) {
          container = container.parentElement;
          if (!container) break;
        }
        
        if (!container) return;
        
        // Extrahuj info
        const titleEl = container.querySelector('h4 a') || link;
        const title = titleEl?.textContent?.trim();
        
        // Najdi obrázek
        const imageEl = container.querySelector('img');
        const imageUrl = imageEl?.src;
        
        // Datum - najdi tabulku nebo elementy s datem
        const dateElements = Array.from(container.querySelectorAll('*')).filter(el => {
          const text = el.textContent;
          return text && text.match(/\d{2}\.\d{2}\.\d{4}/);
        });
        
        let dateText = '';
        if (dateElements.length > 0) {
          dateText = dateElements[0].textContent.trim();
        }
        
        // Popis
        let description = '';
        const paragraphs = container.querySelectorAll('p');
        paragraphs.forEach(p => {
          if (p.textContent && p.textContent.length > 20) {
            description += p.textContent.trim() + ' ';
          }
        });
        
        // Město
        let city = 'Humpolec';
        const strongEls = container.querySelectorAll('strong');
        strongEls.forEach(el => {
          const text = el.textContent.trim();
          if (text && text !== '' && !text.match(/\d{2}\.\d{2}\.\d{4}/)) {
            city = text;
          }
        });
        
        if (title && dateText && href) {
          items.push({
            title,
            dateText,
            description: description.trim(),
            imageUrl,
            detailUrl: href,
            city
          });
        }
      });
      
      return items;
    });
    
    console.log(`Found ${events.length} events from InfoHumpolec`);
    
    // Deduplikace podle URL (může být jeden event víckrát na stránce)
    const uniqueEvents = [];
    const seenUrls = new Set();
    
    for (const event of events) {
      if (!seenUrls.has(event.detailUrl)) {
        seenUrls.add(event.detailUrl);
        uniqueEvents.push(event);
      }
    }
    
    console.log(`Processing ${uniqueEvents.length} unique events...`);
    
    for (const event of uniqueEvents) {
      try {
        if (!event.title || !event.dateText) continue;
        
        const dateInfo = parseHumpolecDate(event.dateText);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping event with invalid date: ${event.title} (${event.dateText})`);
          continue;
        }
        
        // Přeskoč staré události
        if (dateInfo.startAt < new Date()) {
          continue;
        }
        
        const category = categorizeHumpolecEvent(event.title, event.description);
        const city = event.city || 'Humpolec';
        const hash = eventHash(event.title, dateInfo.startAt, city);
        const slug = generateSlug(event.title, dateInfo.startAt, hash);
        
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: event.description || event.title,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt,
          isAllDay: dateInfo.isAllDay,
          city: city,
          imageUrl: event.imageUrl,
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
          organizerName: 'Info Humpolec',
          organizerWeb: 'https://infohumpolec.cz',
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
    
  } catch (error) {
    console.error('Error in Humpolec scraper:', error.message);
    throw error;
  } finally {
    await browser.close();
  }
  
  return savedCount;
}
