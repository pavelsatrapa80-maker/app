import { chromium } from 'playwright';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z Ždár formátu
 * Formát: "4 Apr, Sat" (den měsíc, den v týdnu)
 * Plus čas: "7 – 8:30pm7pm" nebo "All day" nebo "9:30am"
 */
function parseZdarDate(dayText, timeText, currentYear = 2026) {
  if (!dayText) return null;
  
  // Parse "4 Apr, Sat"
  const dayMatch = dayText.match(/(\d{1,2})\s+(\w+)/);
  if (!dayMatch) return null;
  
  const [, day, monthAbbr] = dayMatch;
  
  // Map měsíců
  const monthMap = {
    'jan': 0, 'feb': 1, 'mar': 2, 'apr': 3, 'may': 4, 'jun': 5,
    'jul': 6, 'aug': 7, 'sep': 8, 'oct': 9, 'nov': 10, 'dec': 11
  };
  
  const month = monthMap[monthAbbr.toLowerCase().substring(0, 3)];
  if (month === undefined) return null;
  
  // Vytvoř základní datum
  const baseDate = new Date(currentYear, month, parseInt(day));
  
  // Parse čas
  if (!timeText || timeText.toLowerCase().includes('all day')) {
    // Celý den
    const startAt = new Date(baseDate);
    startAt.setHours(0, 0, 0, 0);
    const endAt = new Date(baseDate);
    endAt.setHours(23, 59, 0, 0);
    return { startAt, endAt, isAllDay: true };
  }
  
  // Hledej čas - může být "7 – 8:30pm7pm" nebo jen "9:30am"
  // Extrahuj první čas
  const timeMatch = timeText.match(/(\d{1,2}):?(\d{2})?\s*(am|pm)/i);
  if (timeMatch) {
    const [, hour, min = '00', meridiem] = timeMatch;
    let hourNum = parseInt(hour);
    
    // Konverze na 24h formát
    if (meridiem.toLowerCase() === 'pm' && hourNum !== 12) {
      hourNum += 12;
    } else if (meridiem.toLowerCase() === 'am' && hourNum === 12) {
      hourNum = 0;
    }
    
    const startAt = new Date(baseDate);
    startAt.setHours(hourNum, parseInt(min), 0, 0);
    
    // Hledej end čas pokud existuje
    const endMatch = timeText.match(/–\s*(\d{1,2}):?(\d{2})?\s*(am|pm)/i);
    let endAt = null;
    if (endMatch) {
      const [, endHour, endMin = '00', endMeridiem] = endMatch;
      let endHourNum = parseInt(endHour);
      
      if (endMeridiem.toLowerCase() === 'pm' && endHourNum !== 12) {
        endHourNum += 12;
      } else if (endMeridiem.toLowerCase() === 'am' && endHourNum === 12) {
        endHourNum = 0;
      }
      
      endAt = new Date(baseDate);
      endAt.setHours(endHourNum, parseInt(endMin), 0, 0);
    }
    
    return { startAt, endAt, isAllDay: false };
  }
  
  // Default - 19:00
  const startAt = new Date(baseDate);
  startAt.setHours(19, 0, 0, 0);
  return { startAt, endAt: null, isAllDay: false };
}

/**
 * Kategorizace Ždár akcí
 */
function categorizeZdarEvent(title, venue) {
  const t = (title + ' ' + (venue || '')).toLowerCase();
  
  if (t.includes('koncert') || t.includes('hudba') || t.includes('muzikál') || t.includes('breezy') || t.includes('quartet')) return 'hudba';
  if (t.includes('divadlo') || t.includes('představení') || t.includes('cimrman')) return 'divadlo';
  if (t.includes('výstav') || t.includes('vernisáž') || t.includes('galerie') || t.includes('muzeum')) return 'kultura';
  if (t.includes('trh') || t.includes('farmář') || t.includes('blešák') || t.includes('fler')) return 'komunita';
  if (t.includes('pouť') || t.includes('slavnost') || t.includes('festival') || t.includes('ples')) return 'komunita';
  if (t.includes('sport') || t.includes('běh') || t.includes('maraton') || t.includes('na kole')) return 'sport';
  if (t.includes('přednáška') || t.includes('workshop') || t.includes('diskuze') || t.includes('lesnický')) return 'vzdělání';
  if (t.includes('dětsk') || t.includes('pro děti') || t.includes('dopravní hřiště')) return 'pro-deti';
  if (t.includes('film') || t.includes('kino')) return 'kultura';
  
  return 'ostatní';
}

/**
 * Hlavní scraper pro Ždár nad Sázavou
 */
export async function runZdarScraper(source) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  let savedCount = 0;
  
  try {
    // Použij správnou URL kalendáře
    await page.goto('https://akce.zdarns.cz', {
      waitUntil: 'domcontentloaded',
      timeout: 60000
    });
    
    await page.waitForTimeout(3000);
    
    // Extrahuj události z kalendáře
    const events = await page.evaluate(() => {
      const items = [];
      
      // Najdi všechny obrázky událostí
      const eventImages = document.querySelectorAll('img[src*="eventGallery"]');
      console.log(`Found ${eventImages.length} event images`);
      
      eventImages.forEach((img, index) => {
        try {
          // Najdi rodičovský kontejner události
          let eventCard = img.closest('.card');
          if (!eventCard) {
            eventCard = img.closest('div');
          }
          
          if (eventCard) {
            const text = eventCard.textContent.trim();
            
            // Extrahuj informace z textu
            // Formát: "KinoNa skok do divočiny /3D/so 4. 4. 2026 14:30 - 16:20Kino VysočinaVíce"
            
            // Najdi kategorii na začátku
            const categoryMatch = text.match(/^(Kino|Koncerty|Divadlo|Děti|Senioři|Vzdělávání|Výstavy|Gastro a trhy|Duchovní|Sport|Ostatní|Plesy|Setkání s občany)/);
            const category = categoryMatch ? categoryMatch[1] : 'ostatní';
            
            // Najdi datum a čas - hledej pattern "den DD. MM. YYYY HH:MM"
            const dateTimeMatch = text.match(/(\w+)\s+(\d{1,2})\.\s+(\d{1,2})\.\s+(\d{4})(?:\s+(\d{1,2}):(\d{2})(?:\s*-\s*(\d{1,2}):(\d{2}))?)?/);
            
            if (dateTimeMatch) {
              const [fullMatch, dayName, day, month, year, startHour, startMin, endHour, endMin] = dateTimeMatch;
              
              // Extrahuj nadpis - text mezi kategorií a datem
              let title = text.substring(category.length);
              const dateIndex = title.indexOf(dayName + ' ' + day + '. ' + month + '. ' + year);
              if (dateIndex > 0) {
                title = title.substring(0, dateIndex).trim();
              }
              
              // Extrahuj místo - text mezi datem a "Více"
              let venue = '';
              const afterDateIndex = text.indexOf(fullMatch) + fullMatch.length;
              const afterDate = text.substring(afterDateIndex);
              const moreIndex = afterDate.indexOf('Více');
              if (moreIndex > 0) {
                venue = afterDate.substring(0, moreIndex).trim();
              }
              
              // Vyčisti nadpis od zbytků
              title = title.replace(/^[\s\n]+|[\s\n]+$/g, '');
              
              if (title && title.length > 2) {
                console.log(`Extracted event: "${title}" on ${day}.${month}.${year} at "${venue}"`);
                
                items.push({
                  title: title.trim(),
                  category: category,
                  venue: venue.trim(),
                  day: parseInt(day),
                  month: parseInt(month),
                  year: parseInt(year),
                  startHour: startHour ? parseInt(startHour) : null,
                  startMin: startMin ? parseInt(startMin) : null,
                  endHour: endHour ? parseInt(endHour) : null,
                  endMin: endMin ? parseInt(endMin) : null
                });
              }
            }
          }
        } catch (error) {
          console.error(`Error processing event ${index}:`, error.message);
        }
      });
      
      console.log(`Total events extracted: ${items.length}`);
      return items;
    });
    
    console.log(`Found ${events.length} events from Ždár nad Sázavou`);
    
    for (const event of events) {
      try {
        if (!event.title || !event.day || !event.month || !event.year) continue;
        
        // OPRAVA TIMEZONE: Použij createPragueDate místo new Date()
        const hour = event.startHour !== null ? event.startHour : 19;
        const minute = event.startMin || 0;
        const startAt = createPragueDate(event.year, event.month, event.day, hour, minute);
        
        // End čas
        let endAt = null;
        if (event.endHour !== null) {
          const endHour = event.endHour;
          const endMin = event.endMin || 0;
          endAt = createPragueDate(event.year, event.month, event.day, endHour, endMin);
        }
        
        // Přeskoč staré události
        if (startAt < new Date()) {
          continue;
        }
        
        const category = categorizeZdarEvent(event.title, event.venue);
        const hash = eventHash(event.title, startAt, event.venue || 'Ždár nad Sázavou');
        const slug = generateSlug(event.title, startAt, hash);
        
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: event.title,
          startAt,
          endAt,
          isAllDay: event.startHour === null,
          city: 'Ždár nad Sázavou',
          venueName: event.venue || '',
          sourceUrl: 'https://akce.zdarns.cz',
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
          organizerName: 'Město Ždár nad Sázavou',
          organizerWeb: 'https://www.zdarns.cz',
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
    console.error('Error in Ždár scraper:', error.message);
    throw error;
  } finally {
    await browser.close();
  }
  
  return savedCount;
}
