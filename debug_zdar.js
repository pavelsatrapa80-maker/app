import { chromium } from 'playwright';

async function debugZdarCalendar() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  
  try {
    console.log('Loading Ždár calendar...');
    await page.goto('https://akce.zdarns.cz', {
      waitUntil: 'domcontentloaded',
      timeout: 60000
    });
    
    await page.waitForTimeout(3000);
    
    // Debug the actual structure
    const debugInfo = await page.evaluate(() => {
      const info = {
        h2Elements: [],
        eventImages: [],
        eventCards: [],
        sampleText: ''
      };
      
      // Find h2 elements
      const h2s = document.querySelectorAll('h2');
      h2s.forEach((h2, index) => {
        info.h2Elements.push({
          index,
          text: h2.textContent.trim(),
          nextSiblingTag: h2.nextElementSibling?.tagName
        });
      });
      
      // Find event images
      const eventImages = document.querySelectorAll('img[src*="eventGallery"]');
      info.eventImages.push(`Found ${eventImages.length} event images`);
      
      // Sample event card analysis
      if (eventImages.length > 0) {
        const firstImg = eventImages[0];
        let card = firstImg.closest('div');
        let attempts = 0;
        while (card && !card.textContent.includes('2026') && attempts < 5) {
          card = card.parentElement;
          attempts++;
        }
        
        if (card) {
          info.eventCards.push({
            text: card.textContent.substring(0, 300),
            html: card.outerHTML.substring(0, 500)
          });
        }
      }
      
      // Get sample text from page
      info.sampleText = document.body.textContent.substring(0, 1000);
      
      return info;
    });
    
    console.log('Debug info:', JSON.stringify(debugInfo, null, 2));
    
    // Test the extraction logic
    const events = await page.evaluate(() => {
      const items = [];
      
      // Look for event images first
      const eventImages = document.querySelectorAll('img[src*="eventGallery"]');
      console.log(`Found ${eventImages.length} event images`);
      
      eventImages.forEach((img, index) => {
        console.log(`Processing image ${index + 1}...`);
        
        // Find the event card container
        let eventCard = img.closest('div');
        let attempts = 0;
        
        // Go up the DOM tree to find the card with event info
        while (eventCard && attempts < 10) {
          const text = eventCard.textContent;
          
          // Check if this element contains date info
          if (text.includes('2026')) {
            console.log(`  Found event card with 2026: "${text.substring(0, 100)}..."`);
            
            // Try to extract event info
            const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
            
            let title = '';
            let category = '';
            let dateTime = '';
            let venue = '';
            
            for (let i = 0; i < lines.length; i++) {
              const line = lines[i];
              
              // Category is usually first (Kino, Koncerty, etc.)
              if (!category && line.match(/^(Kino|Koncerty|Divadlo|Děti|Senioři|Vzdělávání|Výstavy|Gastro a trhy)/)) {
                category = line;
              }
              
              // Title is usually after category and not a date
              if (!title && line.length > 5 && !line.match(/\d{1,2}\.\s+\d{1,2}\.\s+\d{4}/) && line !== category) {
                title = line;
              }
              
              // Date/time line
              if (!dateTime && line.match(/\d{1,2}\.\s+\d{1,2}\.\s+\d{4}/)) {
                dateTime = line;
              }
              
              // Venue is usually after date/time
              if (dateTime && !venue && line.length > 5 && !line.includes('Více') && line !== title && line !== category && line !== dateTime) {
                venue = line;
                break;
              }
            }
            
            if (title && dateTime) {
              console.log(`    Extracted: "${title}" on "${dateTime}" at "${venue}"`);
              items.push({
                title,
                category,
                dateTime,
                venue
              });
            }
            
            break; // Found the right container
          }
          
          eventCard = eventCard.parentElement;
          attempts++;
        }
      });
      
      console.log(`Total events extracted: ${items.length}`);
      return items;
    });
    
    console.log(`\nFinal result: ${events.length} events`);
    events.forEach((event, index) => {
      console.log(`${index + 1}. ${event.title} (${event.category}) - ${event.dateTime} at ${event.venue}`);
    });
    
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await browser.close();
  }
}

debugZdarCalendar().catch(console.error);