import * as cheerio from 'cheerio';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z formátu "Pátek | 10.04. | 18:00"
 */
function parseMdkoKinoProgramDate(dateText) {
  if (!dateText) return null;
  
  // Formát: "Pátek | 10.04. | 18:00" nebo "Středa | 08.04. | 19:00"
  const match = dateText.match(/(\d{1,2})\.(\d{1,2})\.\s*\|\s*(\d{1,2}):(\d{2})/);
  if (!match) return null;
  
  const [, day, month, hour, minute] = match;
  
  // Dynamicky určit rok
  const now = new Date();
  const currentMonth = now.getMonth() + 1; // 1-indexed
  const currentYear = now.getFullYear();
  
  // Pokud je měsíc v minulosti, je to příští rok
  let year = currentYear;
  if (parseInt(month) < currentMonth || 
      (parseInt(month) === currentMonth && parseInt(day) < now.getDate())) {
    year = currentYear + 1;
  }
  
  const startAt = new Date(
    year,
    parseInt(month) - 1,
    parseInt(day),
    parseInt(hour),
    parseInt(minute),
    0,
    0
  );
  
  // Film trvá ~2 hodiny
  const endAt = new Date(startAt);
  endAt.setHours(endAt.getHours() + 2);
  
  return { startAt, endAt, isAllDay: false };
}

/**
 * Hlavní scraper pro MDKO Program Kina
 */
export async function runMdkoKinoProgramScraper(source) {
  let savedCount = 0;
  
  try {
    console.log(`Scraping MDKO Kino Program from ${source.url}`);
    
    // Datum pro filtrování - aktuální datum až +4 měsíce
    const now = new Date();
    const fourMonthsLater = new Date(now);
    fourMonthsLater.setMonth(fourMonthsLater.getMonth() + 4);
    
    console.log(`Date range: ${now.toISOString()} to ${fourMonthsLater.toISOString()}`);
    
    // Scrape 2 stránky programu kina
    const allFilms = [];
    
    for (let pageNum = 1; pageNum <= 2; pageNum++) {
      const url = pageNum === 1
        ? source.url
        : `${source.url}?pg=${pageNum}&`;
      
      console.log(`Scraping page ${pageNum}: ${url}`);
      
      const response = await fetch(url);
      const html = await response.text();
      const $ = cheerio.load(html);
      
      // Najdi všechny karty filmů
      $('a[href*="/program-kina/"]').each((i, elem) => {
        const href = $(elem).attr('href');
        if (!href || !href.includes('.html')) return;
        
        const fullUrl = href.startsWith('http') 
          ? href 
          : `https://mdko.cz${href}`;
        
        // Najdi nadřazený kontejner s informacemi o filmu
        const container = $(elem).closest('div');
        if (!container.length) return;
        
        // Název filmu
        const titleElem = $(elem).find('img').attr('alt') || $(elem).text().trim();
        
        // Hledej datum a čas v textu karty
        let dateText = '';
        let genre = '';
        let price = '';
        
        // Najdi text s datem (např. "Pátek | 10.04. | 18:00")
        container.find('*').each((idx, el) => {
          const text = $(el).text().trim();
          
          // Datum obsahuje "|" a čas
          if (text.includes('|') && text.match(/\d{1,2}\.\d{1,2}\.\s*\|\s*\d{1,2}:\d{2}/)) {
            dateText = text;
          }
          
          // Žánr (např. "Animovaný / dabing", "Komedie")
          if (text && !text.includes('|') && !text.includes('Vstupné') && 
              !text.includes('Detaily') && !text.includes('Vstupenky') &&
              text.length > 5 && text.length < 100) {
            if (!genre && text.match(/[a-záčďéěíňóřšťúůýž]/i)) {
              genre = text;
            }
          }
          
          // Vstupné
          if (text.includes('Vstupné:')) {
            price = text.replace('Vstupné:', '').trim();
          }
        });
        
        if (!dateText) return;
        
        const title = titleElem || 'Film v kině';
        
        allFilms.push({
          title,
          dateText,
          genre,
          price,
          detailUrl: fullUrl
        });
      });
    }
    
    console.log(`Found ${allFilms.length} films`);
    
    for (const film of allFilms) {
      try {
        // Parse datum
        const dateInfo = parseMdkoKinoProgramDate(film.dateText);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping film with invalid date: ${film.title} (${film.dateText})`);
          continue;
        }
        
        // Přeskoč staré události
        if (dateInfo.startAt < now) {
          console.log(`Skipping past film: ${film.title}`);
          continue;
        }
        
        // Přeskoč události více než 4 měsíce dopředu
        if (dateInfo.startAt > fourMonthsLater) {
          console.log(`Skipping film too far in future: ${film.title} (${dateInfo.startAt.toISOString()})`);
          continue;
        }
        
        const hash = eventHash(film.title, dateInfo.startAt, 'Havlíčkův Brod');
        const slug = generateSlug(film.title, dateInfo.startAt, hash);
        
        // Kategorie
        let category = 'film';
        if (film.genre && film.genre.toLowerCase().includes('pro děti')) {
          category = 'pro-deti';
        }
        
        const eventData = {
          id: generateId(),
          title: film.title,
          slug,
          description: `${film.genre || 'Film v kině'}. ${film.price || 'Vstupné dle ceníku.'}`,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt,
          isAllDay: dateInfo.isAllDay,
          venueName: 'MDKO Kino',
          city: 'Havlíčkův Brod',
          sourceUrl: film.detailUrl,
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
        console.log(`Saved: ${film.title} on ${dateInfo.startAt.toISOString()}`);
        
      } catch (error) {
        console.error(`Error processing film ${film.title}:`, error.message);
      }
    }
    
  } catch (error) {
    console.error('Error in MDKO Kino Program scraper:', error.message);
    throw error;
  }
  
  return savedCount;
}
