#!/usr/bin/env node

/**
 * Script pro automatické spuštění všech scraperů
 * Spouští se cronem každý den ve 2:00
 */

const ADMIN_USER = 'admin';
const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'Zizkov2Zizkov-';
const API_URL = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';

const auth = Buffer.from(`${ADMIN_USER}:${ADMIN_PASS}`).toString('base64');

async function runAllScrapers() {
  console.log('='.repeat(60));
  console.log(`Starting automatic scraper run at ${new Date().toLocaleString('cs-CZ')}`);
  console.log('='.repeat(60));
  
  try {
    // 1. Získej všechny zdroje
    console.log('\n📡 Fetching all sources...');
    const sourcesResponse = await fetch(`${API_URL}/api/admin/sources`, {
      headers: {
        'Authorization': `Basic ${auth}`
      }
    });
    
    if (!sourcesResponse.ok) {
      throw new Error(`Failed to fetch sources: ${sourcesResponse.statusText}`);
    }
    
    const sources = await sourcesResponse.json();
    
    console.log(`✅ Found ${sources.length} sources\n`);
    
    // 2. Spusť každý scraper postupně
    let successCount = 0;
    let errorCount = 0;
    const results = [];
    
    for (const source of sources) {
      if (!source.isActive) {
        console.log(`⏭️  Skipping inactive source: ${source.name}`);
        continue;
      }
      
      console.log(`\n🔄 Running scraper: ${source.name}`);
      console.log(`   URL: ${source.url}`);
      console.log(`   City: ${source.city}`);
      
      try {
        const startTime = Date.now();
        
        const scraperResponse = await fetch(`${API_URL}/api/admin/sources/${source.id}/run`, {
          method: 'POST',
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json'
          }
        });
        
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        
        if (!scraperResponse.ok) {
          throw new Error(`HTTP ${scraperResponse.status}: ${scraperResponse.statusText}`);
        }
        
        const result = await scraperResponse.json();
        const eventsFound = result.eventsFound || 0;
        
        console.log(`   ✅ Success: ${eventsFound} events (${duration}s)`);
        
        results.push({
          name: source.name,
          success: true,
          eventsFound,
          duration
        });
        
        successCount++;
        
        // Pauza mezi scrapery (aby nedošlo k přetížení)
        await new Promise(resolve => setTimeout(resolve, 2000));
        
      } catch (error) {
        console.error(`   ❌ Error: ${error.message}`);
        
        results.push({
          name: source.name,
          success: false,
          error: error.message
        });
        
        errorCount++;
      }
    }
    
    // 3. Summary
    console.log('\n' + '='.repeat(60));
    console.log('📊 SCRAPING SUMMARY');
    console.log('='.repeat(60));
    console.log(`Total sources: ${sources.length}`);
    console.log(`✅ Successful: ${successCount}`);
    console.log(`❌ Failed: ${errorCount}`);
    
    const totalEvents = results
      .filter(r => r.success)
      .reduce((sum, r) => sum + r.eventsFound, 0);
    
    console.log(`📅 Total events found: ${totalEvents}`);
    
    console.log('\nDetailed results:');
    results.forEach(r => {
      if (r.success) {
        console.log(`  ✅ ${r.name}: ${r.eventsFound} events (${r.duration}s)`);
      } else {
        console.log(`  ❌ ${r.name}: ${r.error}`);
      }
    });
    
    console.log('\n' + '='.repeat(60));
    console.log(`Completed at ${new Date().toLocaleString('cs-CZ')}`);
    console.log('='.repeat(60));
    
    // Exit s chybovým kódem pokud byly nějaké chyby
    if (errorCount > 0) {
      process.exit(1);
    }
    
  } catch (error) {
    console.error('\n❌ CRITICAL ERROR:', error);
    process.exit(1);
  }
}

// Spusť
runAllScrapers();
