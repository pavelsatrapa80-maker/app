import { chromium } from 'playwright';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z MDKO formátu
 * Formát: "Středa | 08.04. | 19:00" nebo "Hledáme nový termín"
 */
function parseMdkoDate(dateText, currentYear = 2026) {
  if (!dateText) return null;
  
  // Skip events "Hledáme nový termín"
  if (dateText.toLowerCase().includes('hledáme') || dateText.toLowerCase().includes('termín')) {
    return null;
  }
  
  // Formát: "Středa | 08.04. | 19:00"
  const match = dateText.match(/(\d{2})\.(\d{2})\.\s*\|\s*(\d{1,2}):(\d{2})/);
  if (!match) {
    // Možná jen datum bez času "Úterý | 19.05. | 10:00"
    const simpleMatch = dateText.match(/(\d{2})\.(\d{2})\./);
    if (simpleMatch) {
      const [, day, month] = simpleMatch;
      
      // Hledej čas
      const timeMatch = dateText.match(/(\d{1,2}):(\d{2})/);
      let hour = 19;
      let minute = 0;
      
      if (timeMatch) {
        hour = parseInt(timeMatch[1]);
        minute = parseInt(timeMatch[2]);
      }
      
      const startAt = createPragueDate(currentYear, parseInt(month), parseInt(day), hour, minute, 0, 0);
      return { startAt, endAt: null, isAllDay: false };
    }
    return null;
  }
  
  const [, day, month, hour, minute] = match;
  
  const startAt = createPragueDate(currentYear, parseInt(month), parseInt(day), parseInt(hour), parseInt(minute), 0, 0);
  
  return { startAt, endAt: null, isAllDay: false };
}

/**
 * Kategorizace MDKO akcí
 */
function categorizeMdkoEvent(title, description) {
  const t = (title + ' ' + (description || '')).toLowerCase();
  
  if (t.includes('divadlo') || t.includes('představení') || t.includes('komedie') || t.includes('činohra')) return 'divadlo';
  if (t.includes('koncert') || t.includes('hudba') || t.includes('quartet') || t.includes('kapela') || t.includes('show')) return 'hudba';
  if (t.includes('kino') || t.includes('projekce') || t.includes('film')) return 'kultura';
  if (t.includes('dětsk') || t.includes('pro děti') || t.includes('liduščino')) return 'pro-deti';
  if (t.includes('výstav') || t.includes('vernisáž')) return 'kultura';
  if (t.includes('talk show') || t.includes('beseda') || t.includes('přednáška')) return 'vzdělání';
  if (t.includes('travesti')) return 'zábava';
  
  return 'kultura';
}

/**
 * Hlavní scraper pro MDKO Havlíčkův Brod
 */
export async function runMdkoScraper(source) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  let savedCount = 0;
  
  try {
    // Scrape 2 stránky programu
    const allEvents = [];
    
    for (let pageNum = 1; pageNum <= 2; pageNum++) {
      const url = pageNum === 1
        ? 'https://mdko.cz/program-divadla/'
        : `https://mdko.cz/program-divadla/?pg=${pageNum}&`;
      
      console.log(`Scraping MDKO page ${pageNum}: ${url}`);
      
      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: 60000
      });
      
      await page.waitForTimeout(2000);
      
      // Extrahuj události
      const pageEvents = await page.evaluate(() => {
        const items = [];
        
        // Najdi všechny karty událostí - mají obrázek a detaily
        const eventCards = document.querySelectorAll('article, div[class*="event"], .program-item');
        
        // Pokud nenajdeme karty, zkusíme najít linky na detail
        const links = document.querySelectorAll('a[href*="program-divadla"]');
        
        links.forEach(link => {
          const href = link.href;
          
          // Skip hlavní stránku programu
          if (href === 'https://mdko.cz/program-divadla/' || 
              href.includes('?pg=') ||
              href.includes('#')) {
            return;
          }
          
          // Musí to být detail události
          if (!href.includes('.html')) {
            return;
          }
          
          // Najdi nadřazený kontejner
          let container = link;
          for (let i = 0; i < 5; i++) {
            container = container.parentElement;
            if (!container) break;
            
            // Zkontroluj jestli kontejner obsahuje datum
            if (container.textContent && container.textContent.match(/\d{2}\.\d{2}\./)) {
              break;
            }
          }
          
          if (!container) return;
          
          // Extrahuj název
          const title = link.textContent.trim();
          if (!title || title.length < 3) return;
          
          // Najdi datum a čas v kontejneru
          const containerText = container.textContent;
          
          // Hledej formát "Středa | 08.04. | 19:00"
          let dateText = '';
          const dateMatch = containerText.match(/(\w+)\s*\|\s*(\d{2}\.\d{2}\.)\s*\|\s*(\d{1,2}:\d{2})/);
          if (dateMatch) {
            dateText = `${dateMatch[1]} | ${dateMatch[2]} | ${dateMatch[3]}`;
          }
          
          // Najdi popis/typ
          let description = '';
          const descElements = container.querySelectorAll('p, div');
          descElements.forEach(el => {
            const text = el.textContent.trim();
            if (text && text.length > 5 && text.length < 100 && 
                !text.match(/\d{2}\.\d{2}\./) && 
                !text.match(/Vstupné/) &&
                text !== title) {
              description = text;
            }
          });
          
          // Zkontroluj jestli už není přidáno
          const isDuplicate = items.some(item => item.detailUrl === href);
          if (isDuplicate) return;
          
          items.push({
            title,
            dateText,
            description,
            detailUrl: href
          });
        });
        
        return items;
      });
      
      allEvents.push(...pageEvents);
      
      await page.waitForTimeout(1000);
    }
    
    console.log(`Found ${allEvents.length} events from MDKO`);
    
    // Deduplikace
    const uniqueEvents = [];
    const seenUrls = new Set();
    
    for (const event of allEvents) {
      if (!seenUrls.has(event.detailUrl)) {
        seenUrls.add(event.detailUrl);
        uniqueEvents.push(event);
      }
    }
    
    console.log(`Processing ${uniqueEvents.length} unique MDKO events`);
    
    for (const event of uniqueEvents) {
      try {
        if (!event.title || !event.dateText) continue;
        
        // Parse datum
        const dateInfo = parseMdkoDate(event.dateText);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping event with invalid date: ${event.title} (${event.dateText})`);
          continue;
        }
        
        // Přeskoč staré události
        if (dateInfo.startAt < new Date()) {
          continue;
        }
        
        const category = categorizeMdkoEvent(event.title, event.description);
        const hash = eventHash(event.title, dateInfo.startAt, 'MDKO Havlíčkův Brod');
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
          venueName: 'MDKO - Městské divadlo a kino Ostrov',
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
          organizerName: 'MDKO Havlíčkův Brod',
          organizerWeb: 'https://mdko.cz',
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
    console.error('Error in MDKO scraper:', error.message);
    throw error;
  } finally {
    await browser.close();
  }
  
  return savedCount;
}
