// Debug script for InfoHumpolec scraper
import { chromium } from 'playwright';

async function debugHumpolecScraper() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const context = await browser.newContext();
  const page = await context.newPage();
  
  try {
    console.log('Loading InfoHumpolec page...');
    await page.goto('https://infohumpolec.cz/infocentrum/akce/', {
      waitUntil: 'domcontentloaded',
      timeout: 60000
    });
    
    await page.waitForTimeout(2000);
    
    // Extract first few events for debugging
    const events = await page.evaluate(() => {
      const items = [];
      const links = document.querySelectorAll('a[href*="/akce/"]');
      
      // Only get first 3 events for debugging
      for (let i = 0; i < Math.min(3, links.length); i++) {
        const link = links[i];
        const href = link.href;
        
        if (href.includes('?datum=') || href === 'https://infohumpolec.cz/infocentrum/akce/') {
          continue;
        }
        
        let container = link;
        for (let j = 0; j < 5; j++) {
          container = container.parentElement;
          if (!container) break;
        }
        
        if (!container) continue;
        
        const titleEl = container.querySelector('h4 a') || link;
        const title = titleEl?.textContent?.trim();
        
        const imageEl = container.querySelector('img');
        const imageUrl = imageEl?.src;
        
        const dateElements = Array.from(container.querySelectorAll('*')).filter(el => {
          const text = el.textContent;
          return text && text.match(/\d{2}\.\d{2}\.\d{4}/);
        });
        
        let dateText = '';
        if (dateElements.length > 0) {
          dateText = dateElements[0].textContent.trim();
        }
        
        let description = '';
        const paragraphs = container.querySelectorAll('p');
        paragraphs.forEach(p => {
          if (p.textContent && p.textContent.length > 20) {
            description += p.textContent.trim() + ' ';
          }
        });
        
        if (title && dateText && href) {
          items.push({
            title,
            dateText,
            description: description.trim(),
            imageUrl,
            detailUrl: href
          });
        }
      }
      
      return items;
    });
    
    console.log(`Found ${events.length} sample events:`);
    events.forEach((event, i) => {
      console.log(`\nEvent ${i + 1}:`);
      console.log(`  Title: ${event.title}`);
      console.log(`  Date: ${event.dateText}`);
      console.log(`  URL: ${event.detailUrl}`);
      console.log(`  Description: ${event.description.substring(0, 100)}...`);
    });
    
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await browser.close();
  }
}

debugHumpolecScraper().catch(console.error);