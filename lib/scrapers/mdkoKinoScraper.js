import { chromium } from 'playwright';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z názvu filmu MDKO Kino
 * Formáty v názvu: "Biograf sen - Film 9. 11. 17:00" nebo "Biograf sen - Film 12. 10. 17:00"
 */
function parseMdkoKinoDate(title, currentYear = 2026) {
  if (!title) return null;
  
  // Hledej formát "9. 11. 17:00" nebo "12. 10. 17:00" v názvu
  const dateMatch = title.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{1,2}):(\d{2})/);
  if (dateMatch) {
    const [, day, month, hour, minute] = dateMatch;
    
    const startAt = createPragueDate(currentYear, parseInt(month), parseInt(day), parseInt(hour), parseInt(minute), 0, 0);
    
    return { startAt, endAt: null, isAllDay: false };
  }
  
  return null;
}

/**
 * Vyčisti název filmu z "Biograf sen - NÁZEV FILMU datum čas"
 */
function cleanFilmTitle(title) {
  if (!title) return '';
  
  // Odstran "Biograf sen - "
  let cleaned = title.replace(/^Biograf\s+sen\s*-\s*/i, '');
  
  // Odstran datum a čas na konci
  cleaned = cleaned.replace(/\s+\d{1,2}\.\s*\d{1,2}\.\s*\d{1,2}:\d{2}\s*$/,'');
  
  return cleaned.trim();
}

/**
 * Hlavní scraper pro MDKO Kino (Biograf SEN)
 */
export async function runMdkoKinoScraper(source) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  let savedCount = 0;
  
  try {
    // Scrape 2 stránky databáze filmů
    const allFilms = [];
    
    for (let pageNum = 1; pageNum <= 2; pageNum++) {
      const url = pageNum === 1
        ? 'https://mdko.cz/databaze-filmu/'
        : `https://mdko.cz/databaze-filmu/?pg=${pageNum}&`;
      
      console.log(`Scraping MDKO Kino page ${pageNum}: ${url}`);
      
      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: 60000
      });
      
      await page.waitForTimeout(2000);
      
      // Extrahuj filmy
      const pageFilms = await page.evaluate(() => {
        const items = [];
        
        // Najdi všechny odkazy na detail filmu
        const links = document.querySelectorAll('a[href*="/databaze-filmu/"]');
        
        links.forEach(link => {
          const href = link.href;
          
          // Skip hlavní stránka
          if (href === 'https://mdko.cz/databaze-filmu/' || 
              href.includes('?pg=') ||
              href.includes('#')) {
            return;
          }
          
          // Musí končit .html
          if (!href.includes('.html')) {
            return;
          }
          
          // Najdi nadřazený kontejner
          let container = link;
          for (let i = 0; i < 5; i++) {
            container = container.parentElement;
            if (!container) break;
          }
          
          if (!container) return;
          
          // Extrahuj název
          const title = container.textContent.trim().split('\n')[0].trim();
          if (!title || title.length < 5) return;
          
          // Zkontroluj duplicitu
          const isDuplicate = items.some(item => item.detailUrl === href);
          if (isDuplicate) return;
          
          items.push({
            title,
            detailUrl: href
          });
        });
        
        return items;
      });
      
      allFilms.push(...pageFilms);
      
      await page.waitForTimeout(1000);
    }
    
    console.log(`Found ${allFilms.length} total films from MDKO Kino database`);
    
    // Deduplikace
    const uniqueFilms = [];
    const seenUrls = new Set();
    
    for (const film of allFilms) {
      if (!seenUrls.has(film.detailUrl)) {
        seenUrls.add(film.detailUrl);
        uniqueFilms.push(film);
      }
    }
    
    console.log(`Processing ${uniqueFilms.length} unique films`);
    
    for (const film of uniqueFilms) {
      try {
        if (!film.title) continue;
        
        // Parse datum z názvu
        const dateInfo = parseMdkoKinoDate(film.title);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          // Film nemá datum v názvu - přeskoč
          continue;
        }
        
        // Přeskoč staré projekce (starší než včera)
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        yesterday.setHours(0, 0, 0, 0);
        
        if (dateInfo.startAt < yesterday) {
          continue;
        }
        
        // Vyčisti název filmu
        const cleanTitle = cleanFilmTitle(film.title);
        if (!cleanTitle || cleanTitle.length < 3) continue;
        
        const hash = eventHash(cleanTitle, dateInfo.startAt, 'Biograf SEN');
        const slug = generateSlug(cleanTitle, dateInfo.startAt, hash);
        
        const eventData = {
          id: generateId(),
          title: cleanTitle,
          slug,
          description: `Filmová projekce v Biografu SEN: ${cleanTitle}`,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt,
          isAllDay: dateInfo.isAllDay,
          city: 'Havlíčkův Brod',
          venueName: 'Biograf SEN - MDKO',
          sourceUrl: film.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category: 'kultura', // Všechny jsou filmy = kultura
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
        console.log(`Saved: ${cleanTitle} (${dateInfo.startAt.toLocaleDateString('cs-CZ')})`);
        
      } catch (error) {
        console.error(`Error processing film ${film.title}:`, error.message);
      }
    }
    
  } catch (error) {
    console.error('Error in MDKO Kino scraper:', error.message);
    throw error;
  } finally {
    await browser.close();
  }
  
  return savedCount;
}
