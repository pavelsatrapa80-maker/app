import { chromium } from 'playwright';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z GMVHB formátu
 * Formáty: 
 * - "10.4.2026"
 * - "30.4.2026 - 1.5.2026"
 * - "10.3.2026 - 19.4.2026"
 */
function parseGmvhbDate(dateText) {
  if (!dateText) return null;
  
  const text = dateText.trim();
  
  // Rozsah dat "30.4.2026 - 1.5.2026"
  const rangeMatch = text.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})\s*-\s*(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (rangeMatch) {
    const [, startDay, startMonth, startYear, endDay, endMonth, endYear] = rangeMatch;
    
    const startAt = createPragueDate(startYear, parseInt(startMonth), parseInt(startDay), 17, 0, 0, 0);
    const endAt = createPragueDate(endYear, parseInt(endMonth), parseInt(endDay), 20, 0, 0, 0);
    
    return { startAt, endAt, isAllDay: false };
  }
  
  // Jedno datum "10.4.2026"
  const singleMatch = text.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (singleMatch) {
    const [, day, month, year] = singleMatch;
    
    const startAt = createPragueDate(year, parseInt(month), parseInt(day), 17, 0, 0, 0);
    
    return { startAt, endAt: null, isAllDay: false };
  }
  
  return null;
}

/**
 * Kategorizace GMVHB akcí
 */
function categorizeGmvhbEvent(title, description, venue) {
  const t = (title + ' ' + (description || '') + ' ' + (venue || '')).toLowerCase();
  
  if (t.includes('vernisáž') || t.includes('výstav')) return 'kultura';
  if (t.includes('přednáška') || t.includes('beseda') || t.includes('dějin')) return 'vzdělání';
  if (t.includes('čarodějnic') || t.includes('tavba') || t.includes('noc v')) return 'komunita';
  if (t.includes('čtení') || t.includes('vzpomínk') || t.includes('jom ha')) return 'kultura';
  if (t.includes('open call') || t.includes('ateliér')) return 'kultura';
  if (t.includes('dětsk') || t.includes('pro děti')) return 'pro-deti';
  if (t.includes('koncert') || t.includes('hudba')) return 'hudba';
  
  return 'kultura';
}

/**
 * Hlavní scraper pro GMVHB Havlíčkův Brod
 */
export async function runGmvhbScraper(source) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  let savedCount = 0;
  
  try {
    await page.goto('https://gmvhb.cz/akce/', {
      waitUntil: 'domcontentloaded',
      timeout: 60000
    });
    
    await page.waitForTimeout(2500);
    
    // Extrahuj události
    const events = await page.evaluate(() => {
      const items = [];
      
      // Najdi všechny karty akcí
      const eventCards = document.querySelectorAll('article, .event-item, .wp-block-post');
      
      // Pokud nejsou karty, hledej linky na detail akcí
      if (eventCards.length === 0) {
        const links = document.querySelectorAll('a[href*="/akce/"]');
        
        links.forEach(link => {
          const href = link.href;
          
          // Skip hlavní stránka
          if (href === 'https://gmvhb.cz/akce/' || href.includes('#')) {
            return;
          }
          
          // Najdi nadřazený kontejner
          let container = link;
          for (let i = 0; i < 6; i++) {
            container = container.parentElement;
            if (!container) break;
            
            // Zkontroluj jestli obsahuje datum
            if (container.textContent && container.textContent.match(/\d{1,2}\.\d{1,2}\.\d{4}/)) {
              break;
            }
          }
          
          if (!container) return;
          
          // Extrahuj název z h2 nebo h3
          let title = '';
          const titleEl = container.querySelector('h2, h3');
          if (titleEl) {
            title = titleEl.textContent.trim();
          } else {
            title = link.textContent.trim();
          }
          
          if (!title || title.length < 3) return;
          
          // Najdi datum
          const dateMatch = container.textContent.match(/(\d{1,2}\.\d{1,2}\.\d{4}(?:\s*-\s*\d{1,2}\.\d{1,2}\.\d{4})?)/);
          const dateText = dateMatch ? dateMatch[0] : '';
          
          // Najdi místo
          let venue = '';
          const venueTexts = container.textContent.split('\n')
            .map(t => t.trim())
            .filter(t => t.startsWith('Místo:'));
          
          if (venueTexts.length > 0) {
            venue = venueTexts[0].replace('Místo:', '').trim();
          }
          
          // Najdi popis
          let description = '';
          const descTexts = container.textContent.split('\n')
            .map(t => t.trim())
            .filter(t => t.startsWith('Popis:'));
          
          if (descTexts.length > 0) {
            description = descTexts[0].replace('Popis:', '').trim();
          }
          
          // Zkontroluj duplicitu
          const isDuplicate = items.some(item => item.detailUrl === href);
          if (isDuplicate) return;
          
          items.push({
            title,
            dateText,
            venue,
            description,
            detailUrl: href
          });
        });
      } else {
        // Zpracuj karty
        eventCards.forEach(card => {
          const titleEl = card.querySelector('h2, h3');
          if (!titleEl) return;
          
          const title = titleEl.textContent.trim();
          
          const linkEl = card.querySelector('a[href*="/akce/"]');
          if (!linkEl) return;
          
          const detailUrl = linkEl.href;
          
          // Datum
          const dateMatch = card.textContent.match(/(\d{1,2}\.\d{1,2}\.\d{4}(?:\s*-\s*\d{1,2}\.\d{1,2}\.\d{4})?)/);
          const dateText = dateMatch ? dateMatch[0] : '';
          
          // Místo
          let venue = '';
          const venueMatch = card.textContent.match(/Místo:\s*([^\n]+)/);
          if (venueMatch) {
            venue = venueMatch[1].trim();
          }
          
          // Popis
          let description = '';
          const descMatch = card.textContent.match(/Popis:\s*([^\n]+)/);
          if (descMatch) {
            description = descMatch[1].trim();
          }
          
          items.push({
            title,
            dateText,
            venue,
            description,
            detailUrl
          });
        });
      }
      
      return items;
    });
    
    console.log(`Found ${events.length} events from GMVHB`);
    
    for (const event of events) {
      try {
        if (!event.title || !event.dateText) continue;
        
        // Parse datum
        const dateInfo = parseGmvhbDate(event.dateText);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping event with invalid date: ${event.title} (${event.dateText})`);
          continue;
        }
        
        // Přeskoč staré události
        if (dateInfo.startAt < new Date()) {
          continue;
        }
        
        const category = categorizeGmvhbEvent(event.title, event.description, event.venue);
        const hash = eventHash(event.title, dateInfo.startAt, event.venue || 'GMVHB');
        const slug = generateSlug(event.title, dateInfo.startAt, hash);
        
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: event.description || event.title,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt,
          isAllDay: dateInfo.isAllDay,
          city: 'Havlíčkův Brod',
          venueName: event.venue || 'Galerie a muzeum Vysočiny',
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
          organizerName: 'Galerie a muzeum Vysočiny',
          organizerWeb: 'https://gmvhb.cz',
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
    console.error('Error in GMVHB scraper:', error.message);
    throw error;
  } finally {
    await browser.close();
  }
  
  return savedCount;
}
