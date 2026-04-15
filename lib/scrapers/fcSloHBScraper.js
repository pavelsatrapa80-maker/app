import * as cheerio from 'cheerio';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z formátu "11. 4. 2026, 10:15"
 */
function parseFCSloDescription(dateTimeText) {
  if (!dateTimeText) return null;
  
  // Formát: "11. 4. 2026, 10:15"
  const match = dateTimeText.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4}),\s*(\d{1,2}):(\d{2})/);
  if (!match) return null;
  
  const [, day, month, year, hour, minute] = match;
  
  const startAt = new Date(
    parseInt(year),
    parseInt(month) - 1, // Měsíce jsou 0-indexed
    parseInt(day),
    parseInt(hour),
    parseInt(minute),
    0,
    0
  );
  
  // Zápas trvá ~2 hodiny
  const endAt = new Date(startAt);
  endAt.setHours(endAt.getHours() + 2);
  
  return { startAt, endAt, isAllDay: false };
}

/**
 * Hlavní scraper pro FC Slovan Havlíčkův Brod
 */
export async function runFCSloHBScraper(source) {
  let savedCount = 0;
  
  try {
    console.log(`Scraping FC Slovan HB from ${source.url}`);
    
    // Datum pro filtrování - aktuální datum až +4 měsíce
    const now = new Date();
    const fourMonthsLater = new Date(now);
    fourMonthsLater.setMonth(fourMonthsLater.getMonth() + 4);
    
    console.log(`Date range: ${now.toISOString()} to ${fourMonthsLater.toISOString()}`);
    
    // Fetch stránku
    const response = await fetch(source.url);
    const html = await response.text();
    const $ = cheerio.load(html);
    
    const matches = [];
    
    // Najdi sekci "Program zápasů" (budoucí zápasy)
    let inProgramSection = false;
    
    $('h2, a[href*="/match/"]').each((i, elem) => {
      const tagName = $(elem).prop('tagName').toLowerCase();
      
      if (tagName === 'h2') {
        const heading = $(elem).text().trim();
        if (heading === 'Program zápasů') {
          inProgramSection = true;
        } else if (heading === 'Sezóny') {
          inProgramSection = false;
        }
      }
      
      if (tagName === 'a' && inProgramSection) {
        const matchUrl = $(elem).attr('href');
        if (!matchUrl || !matchUrl.includes('/match/')) return;
        
        const fullUrl = matchUrl.startsWith('http') 
          ? matchUrl 
          : `https://www.fcslovanhb.cz${matchUrl}`;
        
        // Parse text z linku
        const text = $(elem).text();
        
        // Hledáme formát: "21. kolo | 11. 4. 2026, 10:15"
        const infoMatch = text.match(/(\d+)\.\s*kolo\s*\|\s*(\d{1,2}\.\s*\d{1,2}\.\s*\d{4},\s*\d{1,2}:\d{2})/);
        if (!infoMatch) return;
        
        const [, round, dateTime] = infoMatch;
        
        // Hledáme týmy v HTML (img alt nebo text)
        const matchHtml = $(elem).html();
        
        // Extract opponent z obrázku nebo textu
        // FC Slovan HB má logo "Logo FCS II.jpg"
        // Soupeř je druhé logo
        const logos = $(elem).find('img');
        let homeTeam = '';
        let awayTeam = '';
        let opponent = '';
        
        logos.each((idx, img) => {
          const src = $(img).attr('src') || '';
          const alt = $(img).attr('alt') || '';
          
          if (src.includes('Logo%20FCS%20II.jpg') || src.includes('Logo FCS II')) {
            // FC Slovan
            if (idx === 0) {
              homeTeam = 'FC Slovan Havlíčkův Brod';
            } else {
              awayTeam = 'FC Slovan Havlíčkův Brod';
            }
          } else {
            // Soupeř
            if (idx === 0) {
              homeTeam = alt || 'Soupeř';
              opponent = alt || 'Soupeř';
            } else {
              awayTeam = alt || 'Soupeř';
              opponent = alt || 'Soupeř';
            }
          }
        });
        
        // Pokud nemáme soupeře z ALT, zkusíme z textu
        if (!opponent || opponent === 'Soupeř') {
          // Text obvykle obsahuje názvy týmů
          const textLines = text.split('\\n').map(l => l.trim()).filter(l => l);
          // Najdi řádek s názvem týmu (ne číslo kola, ne datum)
          for (const line of textLines) {
            if (!line.match(/^\d+\.\s*kolo/) && 
                !line.match(/\d{1,2}\.\s*\d{1,2}\.\s*\d{4}/) &&
                line.length > 3 &&
                !line.includes('FC Slovan')) {
              opponent = line;
              break;
            }
          }
        }
        
        const title = homeTeam && awayTeam 
          ? `${homeTeam} vs ${awayTeam}`
          : `FC Slovan Havlíčkův Brod - ${round}. kolo`;
        
        matches.push({
          title,
          dateTime,
          opponent,
          round,
          detailUrl: fullUrl
        });
      }
    });
    
    console.log(`Found ${matches.length} upcoming matches`);
    
    for (const match of matches) {
      try {
        // Parse datum
        const dateInfo = parseFCSloDescription(match.dateTime);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping match with invalid date: ${match.title} (${match.dateTime})`);
          continue;
        }
        
        // Přeskoč staré události
        if (dateInfo.startAt < now) {
          console.log(`Skipping past match: ${match.title}`);
          continue;
        }
        
        // Přeskoč události více než 4 měsíce dopředu
        if (dateInfo.startAt > fourMonthsLater) {
          console.log(`Skipping match too far in future: ${match.title} (${dateInfo.startAt.toISOString()})`);
          continue;
        }
        
        const hash = eventHash(match.title, dateInfo.startAt, 'Havlíčkův Brod');
        const slug = generateSlug(match.title, dateInfo.startAt, hash);
        
        const eventData = {
          id: generateId(),
          title: match.title,
          slug,
          description: `Fotbalový zápas ${match.round}. kolo - ${match.opponent || 'FC Slovan Havlíčkův Brod'}`,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt,
          isAllDay: dateInfo.isAllDay,
          venueName: 'Stadion FC Slovan',
          city: 'Havlíčkův Brod',
          sourceUrl: match.detailUrl || source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category: 'sport',
          organizerName: 'FC Slovan Havlíčkův Brod',
          organizerWeb: 'https://www.fcslovanhb.cz',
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
        console.log(`Saved: ${match.title} on ${dateInfo.startAt.toISOString()}`);
        
      } catch (error) {
        console.error(`Error processing match ${match.title}:`, error.message);
      }
    }
    
  } catch (error) {
    console.error('Error in FC Slovan HB scraper:', error.message);
    throw error;
  }
  
  return savedCount;
}
