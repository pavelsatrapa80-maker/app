import { chromium } from 'playwright';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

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
  
  const startAt = createPragueDate(startYear, parseInt(startMonth), parseInt(startDay), hour, minute);
  
  // Hledej end datum (pokud je rozsah)
  const endMatch = text.match(/-[^\d]*(\d{2})\.(\d{2})\.(\d{4})/);
  let endAt = null;
  
  if (endMatch) {
    const [, endDay, endMonth, endYear] = endMatch;
    endAt = createPragueDate(endYear, parseInt(endMonth), parseInt(endDay), 23, 59);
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
    
    // Extrahuj všechny události - každá událost má strukturu s městem, datem a názvem
    const events = await page.evaluate(() => {
      const items = [];
      
      // Najdi všechny kontejnery událostí - každá má strukturu s městem, datem a názvem
      const eventContainers = document.querySelectorAll('div');
      
      eventContainers.forEach(container => {
        // Hledej kontejnery které obsahují datum ve formátu DD.MM.YYYY
        const text = container.textContent;
        if (!text || !text.match(/\d{2}\.\d{2}\.\d{4}/)) return;
        
        // Přeskoč příliš dlouhé texty (celá stránka)
        if (text.length > 1000) return;
        
        // Najdi odkaz na akci
        const link = container.querySelector('a[href*="/akce/"]');
        if (!link) return;
        
        const href = link.href;
        if (href.includes('?datum=') || href === 'https://infohumpolec.cz/infocentrum/akce/') {
          return;
        }
        
        // Extrahuj název
        const title = link.textContent?.trim();
        if (!title) return;
        
        // Extrahuj datum - hledej v textu kontejneru
        const dateMatch = text.match(/(\w+\s+\d{2}\.\d{2}\.\d{4})/);
        let dateText = '';
        if (dateMatch) {
          dateText = dateMatch[1];
        }
        
        // Extrahuj město - obvykle je na začátku
        const cityMatch = text.match(/^([A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ][a-záčďéěíňóřšťúůýž\s]+)/);
        let city = 'Humpolec';
        if (cityMatch && cityMatch[1].length < 50) {
          city = cityMatch[1].trim();
        }
        
        // Najdi obrázek
        const imageEl = container.querySelector('img');
        const imageUrl = imageEl?.src;
        
        // Extrahuj popis
        let description = '';
        const textNodes = Array.from(container.childNodes).filter(node => 
          node.nodeType === Node.TEXT_NODE && node.textContent.trim().length > 20
        );
        if (textNodes.length > 0) {
          description = textNodes[0].textContent.trim();
        }
        
        if (title && dateText && href) {
          items.push({
            title,
            dateText,
            description: description.substring(0, 200),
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
