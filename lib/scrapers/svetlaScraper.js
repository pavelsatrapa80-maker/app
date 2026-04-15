import { chromium } from 'playwright';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z Světlá formátu
 * Formáty: 
 * - "Od 17:00" nebo "19:30" (pouze čas, použij z kontextu den)
 * - "10:00 až 17:00" (rozsah v rámci dne)
 * - "Celý den"
 * - "Do 16:30"
 */
function parseSvetlaTime(timeText, dayDate) {
  if (!timeText || !dayDate) return { startAt: dayDate, endAt: null, isAllDay: true };
  
  const text = timeText.trim().toLowerCase();
  
  // "Celý den"
  if (text.includes('celý den') || text.includes('cely den')) {
    const startAt = new Date(dayDate);
    startAt.setHours(0, 0, 0, 0);
    const endAt = new Date(dayDate);
    endAt.setHours(23, 59, 0, 0);
    return { startAt, endAt, isAllDay: true };
  }
  
  // "10:00 až 17:00"
  const rangeMatch = text.match(/(\d{1,2}):(\d{2})\s*až\s*(\d{1,2}):(\d{2})/);
  if (rangeMatch) {
    const [, startHour, startMin, endHour, endMin] = rangeMatch;
    const startAt = new Date(dayDate);
    startAt.setHours(parseInt(startHour), parseInt(startMin), 0, 0);
    const endAt = new Date(dayDate);
    endAt.setHours(parseInt(endHour), parseInt(endMin), 0, 0);
    return { startAt, endAt, isAllDay: false };
  }
  
  // "Od 17:00" nebo jen "19:30"
  const timeMatch = text.match(/(\d{1,2}):(\d{2})/);
  if (timeMatch) {
    const [, hour, min] = timeMatch;
    const startAt = new Date(dayDate);
    startAt.setHours(parseInt(hour), parseInt(min), 0, 0);
    return { startAt, endAt: null, isAllDay: false };
  }
  
  // Default - celý den
  const startAt = new Date(dayDate);
  startAt.setHours(19, 0, 0, 0);
  return { startAt, endAt: null, isAllDay: false };
}

/**
 * Kategorizace Světlá akcí
 */
function categorizeSvetlaEvent(typeTags) {
  if (!typeTags || typeTags.length === 0) return 'ostatní';
  
  const firstType = typeTags[0].toLowerCase();
  
  const categoryMap = {
    'hudba': 'hudba',
    'divadlo': 'divadlo',
    'sport': 'sport',
    'kino': 'kultura',
    'výstavy, trhy a veletrhy': 'komunita',
    'trhy': 'komunita',
    'besedy, přednášky': 'vzdělání',
    'pro děti': 'pro-deti',
    'společenské': 'komunita',
    'gastronomie': 'gastro',
    'úřední': 'ostatní',
    'volný čas': 'ostatní',
    'doporučené': 'ostatní'
  };
  
  for (const [key, value] of Object.entries(categoryMap)) {
    if (firstType.includes(key)) {
      return value;
    }
  }
  
  return 'ostatní';
}

/**
 * Parse datum z textu jako "Sobota 4. 4. 2026" nebo "Dnes"
 */
function parseDayHeader(dayText) {
  // "Sobota 4. 4. 2026"
  const match = dayText.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
  if (match) {
    const [, day, month, year] = match;
    // OPRAVA TIMEZONE: Použij createPragueDate
    return createPragueDate(parseInt(year), parseInt(month), parseInt(day), 0, 0);
  }
  
  // "Dnes" - použij dnešní datum (tohle je OK, nechť zůstane new Date())
  if (dayText.toLowerCase().includes('dnes') || dayText.toLowerCase().includes('today')) {
    return new Date();
  }
  
  return null;
}

/**
 * Hlavní scraper pro Světlá nad Sázavou
 */
export async function runSvetlaScraper(source) {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  let savedCount = 0;
  
  try {
    await page.goto('https://www.svetlans.cz/kalendar-udalosti', {
      waitUntil: 'domcontentloaded',
      timeout: 60000
    });
    
    await page.waitForTimeout(2000);
    
    // Extrahuj události - opravené selektory podle skutečné struktury
    const events = await page.evaluate(() => {
      const items = [];
      const seenUrls = new Set();
      
      // Najdi všechny dny s událostmi
      const dayItems = document.querySelectorAll('li.list__item[data-date]');
      
      dayItems.forEach(dayItem => {
        // Najdi nadpis dne
        const dayHeader = dayItem.querySelector('h3.event__day');
        const dayText = dayHeader ? dayHeader.textContent.trim() : '';
        
        // Najdi všechny události v tomto dni
        const eventItems = dayItem.querySelectorAll('li.event__item');
        
        eventItems.forEach(eventItem => {
          // Najdi odkaz na událost
          const eventLink = eventItem.querySelector('a.event__link');
          if (!eventLink) return;
          
          const href = eventLink.href;
          const title = eventLink.textContent.trim();
          
          // Skip pokud už máme tuto URL nebo je title prázdný
          if (seenUrls.has(href) || !title || title.length < 3) {
            return;
          }
          
          // Skip navigační linky
          if (href.includes('?types=') || 
              href.includes('?page=') || 
              href === 'https://www.svetlans.cz/kalendar-udalosti' ||
              href.includes('#')) {
            return;
          }
          
          seenUrls.add(href);
          
          // Najdi čas události
          let timeText = '';
          const timeElements = eventItem.querySelectorAll('time.event__date');
          const strongElements = eventItem.querySelectorAll('strong.event__date');
          
          if (timeElements.length > 0) {
            // Máme time elementy
            const startTime = timeElements[0].textContent.trim();
            const endTime = timeElements.length > 1 ? timeElements[1].textContent.trim() : '';
            
            if (endTime) {
              timeText = `${startTime} až ${endTime}`;
            } else {
              // Zkontroluj jestli je před časem "Od"
              const strongBefore = eventItem.querySelector('strong.event__date');
              if (strongBefore && strongBefore.textContent.includes('Od')) {
                timeText = `Od ${startTime}`;
              } else {
                timeText = startTime;
              }
            }
          } else if (strongElements.length > 0) {
            // Máme jen strong elementy (např. "Celý den")
            timeText = strongElements[0].textContent.trim();
          }
          
          // Najdi typy události
          const typeLinks = eventItem.querySelectorAll('a.event__type__link');
          const types = Array.from(typeLinks).map(a => a.textContent.trim());
          
          // Najdi popis
          const descElement = eventItem.querySelector('.event__description');
          const description = descElement ? descElement.textContent.trim() : '';
          
          items.push({
            title,
            detailUrl: href,
            dayText,
            timeText,
            types,
            description
          });
        });
      });
      
      return items;
    });
    
    console.log(`Found ${events.length} events from Světlá nad Sázavou`);
    
    for (const event of events) {
      try {
        if (!event.title || !event.dayText) continue;
        
        // Parse datum dne
        const dayDate = parseDayHeader(event.dayText);
        if (!dayDate || isNaN(dayDate.getTime())) {
          console.log(`Skipping event with invalid day: ${event.title} (${event.dayText})`);
          continue;
        }
        
        // Parse čas
        const dateInfo = parseSvetlaTime(event.timeText, dayDate);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping event with invalid time: ${event.title}`);
          continue;
        }
        
        // Přeskoč staré události
        if (dateInfo.startAt < new Date()) {
          continue;
        }
        
        const category = categorizeSvetlaEvent(event.types);
        const hash = eventHash(event.title, dateInfo.startAt, 'Světlá nad Sázavou');
        const slug = generateSlug(event.title, dateInfo.startAt, hash);
        
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: event.description || event.title,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt,
          isAllDay: dateInfo.isAllDay,
          city: 'Světlá nad Sázavou',
          sourceUrl: event.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category,
          organizerName: 'Město Světlá nad Sázavou',
          organizerWeb: 'https://www.svetlans.cz',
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
    console.error('Error in Světlá scraper:', error.message);
    throw error;
  } finally {
    await browser.close();
  }
  
  return savedCount;
}
