import * as cheerio from 'cheerio';
import Event from '../models/Event.js';
import { generateSlug, eventHash, generateId, createPragueDate } from '../utils/eventUtils.js';

/**
 * Parse datum z formátu "25 Čvc" nebo "5 - 21 Dub"
 * Text může obsahovat newlines a HTML, např: "25\n<br>\nČvc"
 */
function parseBezeckyZavodDate(dateText) {
  if (!dateText) return null;
  
  // Odstraň HTML tagy a normalizuj mezery
  const text = dateText.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  
  // Měsíce (české zkratky - různé varianty)
  const monthMap = {
    'led': 0, 'úno': 1, 'úno': 1, 'bře': 2, 'dub': 3, 'kvě': 4, 
    'čvn': 5, 'čer': 5, // červen má dvě varianty
    'čvc': 6, 'srp': 7, 
    'zář': 8, 'z': 8, // září může být zkráceno
    'říj': 9, 'lis': 10, 'pro': 11
  };
  
  // Formát "25 Čvc" nebo "5 - 21 Dub"
  const match = text.match(/(\d{1,2})(?:\s*-\s*(\d{1,2}))?\s+(\w+)/i);
  if (!match) {
    console.log(`Failed to parse date: "${text}"`);
    return null;
  }
  
  const [, startDay, endDay, monthAbbr] = match;
  const month = monthMap[monthAbbr.toLowerCase()];
  
  if (month === undefined) {
    console.log(`Unknown month abbreviation: "${monthAbbr}"`);
    return null;
  }
  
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
    
    // Scrape několik stránek termínovky (zvýšeno na 30 pro pokrytí 4 měsíců dopředu)
    for (let pageNum = 1; pageNum <= 30; pageNum++) {
      const url = pageNum === 1 
        ? 'https://www.bezeckyzavod.cz/zavody/'
        : `https://www.bezeckyzavod.cz/zavody/?strana=${pageNum}`;
      
      console.log(`Scraping page ${pageNum}: ${url}`);
      
      try {
        const response = await fetch(url);
        const html = await response.text();
        const $ = cheerio.load(html);
        
        let pageEventCount = 0;
        
        // Najdi všechny řádky se závody - mají class "zavody"
        $('tr.zavody').each((i, row) => {
          const $row = $(row);
          
          // Datum můžeme vzít z meta tagu itemprop="StartDate" nebo StartDate (spolehlivější než text)
          const metaDate = $row.find('meta[itemprop="StartDate"], meta[itemprop="startDate"]').attr('content');
          
          // Pokud není meta tag, použijeme span.badge-datum jako fallback
          const dateBadge = $row.find('span.badge-datum');
          if (!metaDate && !dateBadge.length) return;
          
          let parsedDate = null;
          let dateText = '';
          
          if (metaDate) {
            // Format: "2026-07-25 00:00:00" nebo "2026-07-25"
            parsedDate = new Date(metaDate);
            if (isNaN(parsedDate.getTime())) {
              console.log(`Invalid meta date: ${metaDate}`);
              return;
            }
            // Pro zpětnou kompatibilitu vytvoříme dateText
            const day = parsedDate.getDate();
            const monthNames = ['Led', 'Úno', 'Bře', 'Dub', 'Kvě', 'Čvn', 'Čvc', 'Srp', 'Zář', 'Říj', 'Lis', 'Pro'];
            const month = monthNames[parsedDate.getMonth()];
            dateText = `${day} ${month}`;
          } else {
            // Fallback na text badge
            dateText = dateBadge.text().replace(/\s+/g, ' ').trim();
          }
          
          // Název závodu (odkaz)
          const titleLink = $row.find('td a[href*="bezeckyzavod.cz"]');
          if (!titleLink.length) return;
          
          const title = titleLink.find('span[itemprop="Name"]').text().trim() || titleLink.text().trim();
          const detailUrl = titleLink.attr('href');
          if (!detailUrl) return;
          
          // Místo je v span[itemprop="streetAddress"]
          const citySpan = $row.find('span[itemprop="streetAddress"]');
          if (!citySpan.length) return;
          
          const city = citySpan.text().trim();
          
          // Hledáme pouze Vysočina města a obce
          const vysocinaCities = [
            'Havlíčkův Brod', 'Havlíčkova Borová',
            'Jihlava', 'Humpolec', 
            'Žďár', 'Chotěboř', 
            'Světlá', 'Pelhřimov', 
            'Třebíč', 'Telč', 
            'Moravské Budějovice', 'Přibyslav',
            'Polná', 'Pacov', 
            'Velké Meziříčí', 'Bystřice',
            'Nové Město', 'Ledeč',
            'Golčův Jeníkov', 'Kámen'
          ];
          
          const isVysocina = vysocinaCities.some(vCity => city.includes(vCity));
          if (!isVysocina) return; // Přeskoč závody mimo Vysočinu
          
          allEvents.push({
            title,
            dateText,
            parsedDate, // Přidáme už parsované datum
            city,
            detailUrl
          });
          
          pageEventCount++;
        });
        
        console.log(`Page ${pageNum}: found ${pageEventCount} events`);
        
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
        if (!event.title || !event.city) continue;
        
        // Parse datum - pokud už máme parsedDate z meta tagu, použijeme ho
        let dateInfo;
        if (event.parsedDate && !isNaN(event.parsedDate.getTime())) {
          dateInfo = {
            startAt: event.parsedDate,
            endAt: null,
            isAllDay: false
          };
        } else if (event.dateText) {
          // Fallback na parsování textu
          dateInfo = parseBezeckyZavodDate(event.dateText);
          if (!dateInfo || !dateInfo.startAt || isNaN(dateInfo.startAt.getTime())) {
            console.log(`Skipping event with invalid date: ${event.title} (${event.dateText})`);
            continue;
          }
        } else {
          console.log(`Skipping event without date: ${event.title}`);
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
