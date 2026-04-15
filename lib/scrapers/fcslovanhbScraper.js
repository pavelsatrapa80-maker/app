import * as cheerio from 'cheerio';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z formátu "11.4.2026" nebo "23.5.2026"
 */
function parseFcSlovanDate(dateText, currentYear = 2026) {
  if (!dateText) return null;
  
  // Formát: "11.4.2026" nebo "23.5.2026"
  const match = dateText.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (!match) return null;
  
  const [, day, month, year] = match;
  
  // Fotbalové zápasy obvykle začínají v 17:00 v pracovní dny, 15:00 o víkendu
  // Pro jednoduchost dáme 17:00
  const startAt = createPragueDate(parseInt(year), parseInt(month), parseInt(day), 17, 0, 0, 0);
  
  return { startAt, endAt: null, isAllDay: false };
}

/**
 * Hlavní scraper pro FC Slovan Havlíčkův Brod
 */
export async function runFcSlovanHbScraper(source) {
  let savedCount = 0;
  
  try {
    console.log(`Scraping FC Slovan HB from ${source.url}`);
    
    const response = await fetch(source.url);
    const html = await response.text();
    const $ = cheerio.load(html);
    
    // Datum pro filtrování - aktuální datum až +30 dní
    const now = new Date();
    const thirtyDaysLater = new Date(now);
    thirtyDaysLater.setDate(thirtyDaysLater.getDate() + 30);
    
    console.log(`Date range: ${now.toISOString()} to ${thirtyDaysLater.toISOString()}`);
    
    const allMatches = [];
    
    // Najdi všechny zápasy v div.specMatchBox
    $('.specMatchBox').each((i, box) => {
      const $box = $(box);
      
      // Soupeř (název týmu)
      const opponent = $box.find('.cNameBox h3').text().trim();
      if (!opponent) return;
      
      // Datum zápasu
      const dateText = $box.find('.matchDate').text().trim();
      if (!dateText) return;
      
      // Soutěž
      const competition = $box.find('.compName').text().trim();
      
      // Místo konání
      const venue = $box.find('.tPlace').text().trim();
      
      allMatches.push({
        opponent,
        dateText,
        competition,
        venue
      });
    });
    
    console.log(`Found ${allMatches.length} matches`);
    
    for (const match of allMatches) {
      try {
        if (!match.opponent || !match.dateText) continue;
        
        // Parse datum
        const dateInfo = parseFcSlovanDate(match.dateText);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping match with invalid date: ${match.opponent} (${match.dateText})`);
          continue;
        }
        
        // Přeskoč staré zápasy (před dneškem)
        if (dateInfo.startAt < now) {
          console.log(`Skipping past match: ${match.opponent} (${dateInfo.startAt.toISOString()})`);
          continue;
        }
        
        // Přeskoč zápasy více než 30 dní dopředu
        if (dateInfo.startAt > thirtyDaysLater) {
          console.log(`Skipping match too far in future: ${match.opponent} (${dateInfo.startAt.toISOString()})`);
          continue;
        }
        
        const title = `FC Slovan HB vs ${match.opponent}`;
        const description = match.competition ? 
          `Fotbalový zápas FC Slovan Havlíčkův Brod proti ${match.opponent}. Soutěž: ${match.competition}` :
          `Fotbalový zápas FC Slovan Havlíčkův Brod proti ${match.opponent}`;
        
        const hash = eventHash(title, dateInfo.startAt, 'Havlíčkův Brod');
        const slug = generateSlug(title, dateInfo.startAt, hash);
        
        const eventData = {
          id: generateId(),
          title,
          slug,
          description,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt || dateInfo.startAt,
          isAllDay: dateInfo.isAllDay,
          venueName: match.venue || 'Na Losích 2848, Havlíčkův Brod',
          city: 'Havlíčkův Brod',
          sourceUrl: source.url,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category: 'sport',
          organizerName: 'FC Slovan Havlíčkův Brod',
          organizerWeb: 'http://www.fcslovanhb.cz/',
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
        console.log(`Saved: ${title} on ${dateInfo.startAt.toISOString()}`);
        
      } catch (error) {
        console.error(`Error processing match ${match.opponent}:`, error.message);
      }
    }
    
  } catch (error) {
    console.error('Error in FC Slovan HB scraper:', error.message);
    throw error;
  }
  
  return savedCount;
}
