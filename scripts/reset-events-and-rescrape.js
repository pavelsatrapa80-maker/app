#!/usr/bin/env node

/**
 * Reset Events and Re-scrape Script
 * 
 * Tento skript:
 * 1. Smaže VŠECHNY staré události z databáze
 * 2. Spustí všechny scrapery znovu s opraveným timezone
 * 
 * Použití: node scripts/reset-events-and-rescrape.js
 */

import mongoose from 'mongoose';
import Event from '../lib/models/Event.js';
import ScraperSource from '../lib/models/ScraperSource.js';
import { runTicScraper } from '../lib/scrapers/ticScraper.js';
import { runKkvScraper } from '../lib/scrapers/kkvScraper.js';
import { runDkoScraper } from '../lib/scrapers/dkoScraper.js';
import { runDojihlavyScraper } from '../lib/scrapers/dojihlavyScraper.js';
import { runHmaScraper } from '../lib/scrapers/hmaScraper.js';
import { runJihlavaScraper } from '../lib/scrapers/jihlavaScraper.js';
import { runHumpolecScraper } from '../lib/scrapers/humpolecScraper.js';
import { runSvetlaScraper } from '../lib/scrapers/svetlaScraper.js';
import { runZdarScraper } from '../lib/scrapers/zdarScraper.js';
import { runBezeckyZavodScraper } from '../lib/scrapers/bezeckyZavodScraper.js';
import { runFCSloHBScraper } from '../lib/scrapers/fcSloHBScraper.js';
import { runFcSlovanHbScraper } from '../lib/scrapers/fcslovanhbScraper.js';
import { runMdkoKinoProgramScraper } from '../lib/scrapers/mdkoKinoProgramScraper.js';
import { runMdkoScraper } from '../lib/scrapers/mdkoScraper.js';
import { runGmvhbScraper } from '../lib/scrapers/gmvhbScraper.js';
import { runMdkoKinoScraper } from '../lib/scrapers/mdkoKinoScraper.js';
import { runHdjScraper } from '../lib/scrapers/hdjScraper.js';

const scraperMap = {
  'TIC Havlíčkův Brod': runTicScraper,
  'KKV Havlíčkův Brod': runKkvScraper,
  'DKO Jihlava': runDkoScraper,
  'DoJihlavy.cz': runDojihlavyScraper,
  'Horácká multifunkční aréna': runHmaScraper,
  'Město Jihlava - Kalendář akcí': runJihlavaScraper,
  'Info Humpolec': runHumpolecScraper,
  'Světlá nad Sázavou': runSvetlaScraper,
  'Ždár nad Sázavou': runZdarScraper,
  'Běžecké závody Vysočina': runBezeckyZavodScraper,
  'FC Slovan HB': runFCSloHBScraper,
  'FC Slovan HB (Sportmap)': runFcSlovanHbScraper,
  'MDKO Kino Program': runMdkoKinoProgramScraper,
  'MDKO Havlíčkův Brod': runMdkoScraper,
  'GMVHB Havlíčkův Brod': runGmvhbScraper,
  'MDKO Kino HB': runMdkoKinoScraper,
  'Horácké divadlo Jihlava': runHdjScraper,
};

async function main() {
  try {
    console.log('============================================================');
    console.log('RESET EVENTS & RE-SCRAPE');
    console.log('OPRAVA TIMEZONE BUGU - Smazání starých dat a nové scrapování');
    console.log('============================================================\n');

    // 1. Připoj se k databázi
    const mongoUrl = process.env.MONGO_URL || 'mongodb://localhost:27017/akce-vysocina';
    await mongoose.connect(mongoUrl);
    console.log('✅ Připojeno k databázi\n');

    // 2. Smaž všechny staré události
    console.log('🗑️  Mažu všechny staré události...');
    const deleteResult = await Event.deleteMany({});
    console.log(`✅ Smazáno ${deleteResult.deletedCount} událostí\n`);

    // 3. Načti aktivní zdroje
    console.log('📡 Načítám aktivní scrapery...');
    const sources = await ScraperSource.find({ isActive: true }).lean();
    console.log(`✅ Nalezeno ${sources.length} aktivních scraperů\n`);

    // 4. Spusť všechny scrapery
    let totalEvents = 0;
    let successCount = 0;
    let failCount = 0;

    for (const source of sources) {
      const scraperFn = scraperMap[source.name];
      
      if (!scraperFn) {
        console.log(`⚠️  Scraper pro "${source.name}" nenalezen, přeskakuji...`);
        continue;
      }

      console.log(`\n🔄 Spouštím: ${source.name}`);
      console.log(`   URL: ${source.url}`);
      console.log(`   Město: ${source.city}`);

      const startTime = Date.now();
      
      try {
        const count = await scraperFn(source);
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        
        totalEvents += count;
        successCount++;
        
        console.log(`   ✅ Úspěch: ${count} událostí (${duration}s)`);
        
        // Update scraper status
        await ScraperSource.updateOne(
          { _id: source._id },
          {
            $set: {
              lastRunAt: new Date(),
              lastStatus: 'success',
              eventsFound: count,
            },
          }
        );
      } catch (error) {
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        failCount++;
        
        console.log(`   ❌ Chyba: ${error.message} (${duration}s)`);
        
        // Update scraper status
        await ScraperSource.updateOne(
          { _id: source._id },
          {
            $set: {
              lastRunAt: new Date(),
              lastStatus: 'error',
              lastError: error.message,
            },
          }
        );
      }
    }

    // 5. Shrnutí
    console.log('\n============================================================');
    console.log('SHRNUTÍ');
    console.log('============================================================');
    console.log(`✅ Úspěšné scrapery: ${successCount}/${sources.length}`);
    console.log(`❌ Neúspěšné scrapery: ${failCount}/${sources.length}`);
    console.log(`📊 Celkem nových událostí: ${totalEvents}`);
    console.log('\n✅ HOTOVO! Všechny události mají nyní správný timezone.');
    console.log('============================================================\n');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('\n❌ KRITICKÁ CHYBA:', error);
    process.exit(1);
  }
}

main();
