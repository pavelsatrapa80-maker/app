import { chromium } from 'playwright';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z HDJ formátu
 * Formát: "St 8/4 19:00" (den týdne, den/měsíc čas)
 */
function parseHdjDate(dayText, currentYear = 2026) {
  if (!dayText) return null;
  
  // "St 8/4 19:00" nebo "8/4 19:00"
  const match = dayText.match(/(\d{1,2})\/(\d{1,2})\s+(\d{1,2}):(\d{2})/);
  if (!match) return null;
  
  const [, day, month, hour, minute] = match;
  
  const startAt = createPragueDate(currentYear, parseInt(month), parseInt(day), parseInt(hour), parseInt(minute), 0, 0);
  
  return { startAt, endAt: null, isAllDay: false };
}

/**
 * Kategorizace HDJ představení
 */
function categorizeHdjEvent(title, description, sceneType) {
  const t = (title + ' ' + (description || '') + ' ' + (sceneType || '')).toLowerCase();
  
  // Jazz večery  
  if (t.includes('jazz') || t.includes('adam urban') || t.includes('hifive')) return 'hudba';
  
  // Hudební představení
  if (t.includes('koncert') || t.includes('hudební') || t.includes('mahler') || t.includes('wagner')) return 'hudba';
  
  // Pro děti
  if (t.includes('nejmenší') || t.includes('0 - 3') || t.includes('pohádka') || 
      t.includes('pinocchio') || t.includes('čarodějnice') || t.includes('karkulka')) return 'pro-deti';
  
  // Vše ostatní je divadlo
  return 'divadlo';
}

/**
 * Hlavní scraper pro Horácké divadlo Jihlava
 */
export async function runHdjScraper(source) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  let savedCount = 0;
  
  try {
    // Scrape aktuální a následující 2 měsíce
    const now = new Date();
    const months = [];
    
    for (let i = 0; i < 3; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      months.push(`${year}-${month}`);
    }
    
    const allEvents = [];
    
    for (const monthStr of months) {
      const url = `https://www.hdj.cz/program/${monthStr}`;
      console.log(`Scraping HDJ: ${url}`);
      
      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: 60000
      });
      
      await page.waitForTimeout(2000);
      
      // Extrahuj události
      const pageEvents = await page.evaluate(() => {
        const items = [];
        
        // Najdi všechny bloky s představením
        // Každá událost má obrázek, nadpis s odkazem, datum a čas
        const eventBlocks = document.querySelectorAll('a[href*="/inscenace/"], a[href*="/nejsme-jen-divadlo/"]');
        
        eventBlocks.forEach(link => {
          const href = link.href;
          
          // Skip pokud není validní odkaz na inscenaci
          if (!href.includes('/inscenace/') && !href.includes('/nejsme-jen-divadlo/')) {
            return;
          }
          
          // Najdi nadřazený kontejner
          let container = link;
          for (let i = 0; i < 6; i++) {
            container = container.parentElement;
            if (!container) break;
            
            // Pokud má datum, je to pravděpodobně správný kontejner
            if (container.textContent.match(/\d{1,2}\/\d{1,2}/)) {
              break;
            }
          }
          
          if (!container) return;
          
          // Extrahuj název
          const title = link.textContent.trim();
          if (!title || title.length < 3) return;
          
          // Najdi datum a čas  "8/4" a "19:00"
          const containerText = container.textContent;
          
          let dateText = '';
          const dateMatch = containerText.match(/(\d{1,2})\/(\d{1,2})/);
          const timeMatch = containerText.match(/(\d{1,2}):(\d{2})/);
          
          if (dateMatch && timeMatch) {
            dateText = `${dateMatch[0]} ${timeMatch[0]}`;
          } else {
            return; // Bez data a času není validní událost
          }
          
          // Najdi typ scény
          let sceneType = '';
          if (containerText.includes('Velká scéna')) {
            sceneType = 'Velká scéna';
          } else if (containerText.includes('Malá scéna')) {
            sceneType = 'Malá scéna';
          } else if (containerText.includes('Divadelní klub')) {
            sceneType = 'Divadelní klub';
          } else if (containerText.includes('Divadelní dvorek')) {
            sceneType = 'Divadelní dvorek';
          }
          
          // Najdi obrázek
          const imgEl = container.querySelector('img');
          const imageUrl = imgEl?.src;
          
          // Popis (dodatečný text)
          let description = '';
          const paragraphs = container.querySelectorAll('p');
          if (paragraphs.length > 0) {
            description = paragraphs[0].textContent.trim();
          }
          
          items.push({
            title,
            dateText,
            sceneType,
            imageUrl,
            description,
            detailUrl: href
          });
        });
        
        return items;
      });
      
      allEvents.push(...pageEvents);
      
      await page.waitForTimeout(1000);
    }
    
    console.log(`Found ${allEvents.length} total events from HDJ`);
    
    // Deduplikace podle URL
    const uniqueEvents = [];
    const seenKeys = new Set();
    
    for (const event of allEvents) {
      const key = `${event.title}-${event.dateText}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        uniqueEvents.push(event);
      }
    }
    
    console.log(`Processing ${uniqueEvents.length} unique HDJ events`);
    
    for (const event of uniqueEvents) {
      try {
        if (!event.title || !event.dateText) continue;
        
        // Parse datum
        const dateInfo = parseHdjDate(event.dateText);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping event with invalid date: ${event.title} (${event.dateText})`);
          continue;
        }
        
        // Přeskoč staré události
        if (dateInfo.startAt < new Date()) {
          continue;
        }
        
        const category = categorizeHdjEvent(event.title, event.description, event.sceneType);
        const hash = eventHash(event.title, dateInfo.startAt, 'Horácké divadlo Jihlava');
        const slug = generateSlug(event.title, dateInfo.startAt, hash);
        
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: event.description || event.title,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt,
          isAllDay: dateInfo.isAllDay,
          city: 'Jihlava',
          venueName: event.sceneType || 'Horácké divadlo Jihlava',
          imageUrl: event.imageUrl,
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
          organizerName: 'Horácké divadlo Jihlava',
          organizerWeb: 'https://www.hdj.cz',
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
    console.error('Error in HDJ scraper:', error.message);
    throw error;
  } finally {
    await browser.close();
  }
  
  return savedCount;
}
