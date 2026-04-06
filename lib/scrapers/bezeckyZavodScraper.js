import * as cheerio from 'cheerio';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId } from '../utils/eventUtils.js';

/**
 * Parse datum z formátu "4 Dub" nebo "5 - 21 Dub"
 */
function parseBezeckyZavodDate(dateText) {
  if (!dateText) return null;
  
  // Odstraň mezery a zpracuj
  const text = dateText.trim();
  
  // Měsíce
  const monthMap = {
    'led': 0, 'úno': 1, 'bře': 2, 'dub': 3, 'kvě': 4, 'čvn': 5,
    'čvc': 6, 'srp': 7, 'zář': 8, 'říj': 9, 'lis': 10, 'pro': 11
  };
  
  // Formát "4 Dub" nebo "4 - 21 Dub"
  const match = text.match(/(\d{1,2})(?:\s*-\s*(\d{1,2}))?\s+(\w+)/);
  if (!match) return null;
  
  const [, startDay, endDay, monthAbbr] = match;
  const month = monthMap[monthAbbr.toLowerCase()];
  
  if (month === undefined) return null;
  
  // Dynamicky určit rok - pokud je měsíc v minulosti, použij příští rok
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  
  // Pokud je měsíc události dříve než aktuální měsíc, je to příští rok
  let year = currentYear;
  if (month < currentMonth || (month === currentMonth && parseInt(startDay) < now.getDate())) {
    year = currentYear + 1;
  }
  
  const startAt = new Date(year, month, parseInt(startDay), 10, 0, 0, 0);
  
  let endAt = null;
  if (endDay) {
    endAt = new Date(year, month, parseInt(endDay), 18, 0, 0, 0);
  }
  
  return { startAt, endAt, isAllDay: false };
}

/**
 * Hlavní scraper pro běžecké závody Vysočina
 */
export async function runBezeckyZavodScraper(source) {
  let savedCount = 0;
  
  try {
    console.log(`Scraping Běžecké závody from ${source.url}`);
    
    // Datum pro filtrování - aktuální datum až +4 měsíce
    const now = new Date();
    const fourMonthsLater = new Date(now);
    fourMonthsLater.setMonth(fourMonthsLater.getMonth() + 4);
    
    console.log(`Date range: ${now.toISOString()} to ${fourMonthsLater.toISOString()}`);
    
    const allEvents = [];
    
    // Scrape několik stránek termínovky
    for (let pageNum = 1; pageNum <= 10; pageNum++) {
      const url = pageNum === 1 
        ? 'https://www.bezeckyzavod.cz/zavody/'
        : `https://www.bezeckyzavod.cz/zavody/?strana=${pageNum}`;
      
      console.log(`Scraping page ${pageNum}: ${url}`);
      
      try {
        const response = await fetch(url);
        const html = await response.text();
        const $ = cheerio.load(html);
        
        let pageEventCount = 0;
        
        // Najdi všechny řádky se závody
        $('tr').each((i, row) => {
          const $row = $(row);
          
          // Hledáme řádky s datem (např. "4 Dub")
          const dateCell = $row.find('td').eq(0);
          const dateText = dateCell.text().trim();
          
          if (!dateText || !dateText.match(/\d{1,2}\s+\w+/)) return;
          
          // Název závodu (odkaz)
          const titleLink = $row.find('td a[href*="/zavod/"]');
          if (!titleLink.length) return;
          
          const title = titleLink.text().trim();
          const detailUrl = 'https://www.bezeckyzavod.cz' + titleLink.attr('href');
          
          // Místo (může být ve 2. nebo 3. sloupci)
          let city = '';
          $row.find('td').each((idx, cell) => {
            const text = $(cell).text().trim();
            // Hledáme Vysočinu města a obce
            if (text.includes('Havlíčkův Brod') || text.includes('Havlíčkova Borová') ||
                text.includes('Jihlava') || text.includes('Humpolec') || 
                text.includes('Žďár') || text.includes('Chotěboř') || 
                text.includes('Světlá') || text.includes('Pelhřimov') || 
                text.includes('Třebíč') || text.includes('Telč') || 
                text.includes('Moravské Budějovice') || text.includes('Přibyslav') ||
                text.includes('Polná') || text.includes('Pacov') || 
                text.includes('Velké Meziříčí') || text.includes('Bystřice') ||
                text.includes('Nové Město') || text.includes('Ledeč') ||
                text.includes('Golčův Jeníkov') || text.includes('Kámen')) {
              city = text;
            }
          });
          
          if (!city) return; // Přeskoč závody mimo Vysočinu
          
          allEvents.push({
            title,
            dateText,
            city,
            detailUrl
          });
          
          pageEventCount++;
        });
        
        console.log(`Page ${pageNum}: found ${pageEventCount} events`);
        
        // Pokud jsme nenašli žádné závody na této stránce, zastavíme
        if (pageEventCount === 0 && pageNum > 1) {
          console.log(`No new events found on page ${pageNum}, stopping`);
          break;
        }
        
        // Malá pauza mezi požadavky
        await new Promise(resolve => setTimeout(resolve, 500));
        
      } catch (error) {
        console.error(`Error scraping page ${pageNum}:`, error.message);
        break;
      }
    }
    
    console.log(`Total events found: ${allEvents.length}`);
    
    // Filtruj pouze Vysočina události
    const vysocinEvents = allEvents.filter(e => e.city);
    console.log(`Filtered to ${vysocinEvents.length} events from Vysočina`);
    
    for (const event of vysocinEvents) {
      try {
        if (!event.title || !event.dateText || !event.city) continue;
        
        // Parse datum
        const dateInfo = parseBezeckyZavodDate(event.dateText);
        if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
          console.log(`Skipping event with invalid date: ${event.title} (${event.dateText})`);
          continue;
        }
        
        // Přeskoč staré události (před dneškem)
        if (dateInfo.startAt < now) {
          console.log(`Skipping past event: ${event.title} (${dateInfo.startAt.toISOString()})`);
          continue;
        }
        
        // Přeskoč události více než 4 měsíce dopředu
        if (dateInfo.startAt > fourMonthsLater) {
          console.log(`Skipping event too far in future: ${event.title} (${dateInfo.startAt.toISOString()})`);
          continue;
        }
        
        const hash = eventHash(event.title, dateInfo.startAt, event.city);
        const slug = generateSlug(event.title, dateInfo.startAt, hash);
        
        const eventData = {
          id: generateId(),
          title: event.title,
          slug,
          description: `Běžecký závod v regionu Vysočina`,
          startAt: dateInfo.startAt,
          endAt: dateInfo.endAt || dateInfo.startAt,
          isAllDay: dateInfo.isAllDay,
          venueName: event.city,
          city: event.city,
          sourceUrl: event.detailUrl,
          sourceType: 'SCRAPER',
          sourceName: source.name,
          category: 'sport',
          organizerName: 'Běžecké závody Vysočina',
          organizerWeb: 'https://www.bezeckyzavod.cz',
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
        console.log(`Saved: ${event.title} on ${dateInfo.startAt.toISOString()}`);
        
      } catch (error) {
        console.error(`Error processing event ${event.title}:`, error.message);
      }
    }
    
  } catch (error) {
    console.error('Error in Běžecké závody scraper:', error.message);
    throw error;
  }
  
  return savedCount;
}
