/**
 * Migration script: Odstranění duplicitních událostí z databáze
 * 
 * Tento script smaže události s duplicitními slugy.
 * Následně scrapery vytvoří nové záznamy s unikátními slugy.
 */

import mongoose from 'mongoose';
import Event from '../lib/models/Event.js';

// MongoDB připojení
const MONGO_URL = process.env.MONGO_URL || 'mongodb://localhost:27017/akce_vysocina';

// Problematické slugy z error logů
const DUPLICATE_SLUGS = [
  'komentovana-prohlidka-stredni-umeleckoprumyslove-skoly-v-hel-16-04-2026',
  'dr-hana-blochova-hvezdny-prach-v-nas-16-04-2026',
  'gdg-jihlava-petr-pouchly-jezevec-rizeni-zmeny-uvnitr-cizi-or-16-04-2026',
  'latinska-amerika-16-04-2026',
  'nekonecne-krajiny-kouzlo-proceduralniho-generovani-16-04-2026',
  'milo-karvas-koncert-s-povidanim-na-konci-16-04-2026',
  'sportovec-jihlavska-2025-16-04-2026',
  '420people-42people-where-16-04-2026',
  'epydemye-16-04-2026'
];

async function removeDuplicates() {
  try {
    console.log('Připojuji se k MongoDB...');
    await mongoose.connect(MONGO_URL);
    console.log('✅ Připojeno k MongoDB\n');

    console.log('Mazání událostí s duplicitními slugy...\n');

    for (const slug of DUPLICATE_SLUGS) {
      const events = await Event.find({ slug });
      
      if (events.length > 0) {
        console.log(`📌 Slug: ${slug}`);
        console.log(`   Nalezeno: ${events.length} událostí`);
        
        // Smaž všechny události s tímto slugem
        const result = await Event.deleteMany({ slug });
        console.log(`   ✅ Smazáno: ${result.deletedCount} událostí\n`);
      }
    }

    // Najdi další možné duplicity
    console.log('\n' + '='.repeat(60));
    console.log('Hledám další duplicity v databázi...\n');
    
    const duplicates = await Event.aggregate([
      { $group: { _id: '$slug', count: { $sum: 1 }, docs: { $push: '$$ROOT' } } },
      { $match: { count: { $gt: 1 } } }
    ]);

    if (duplicates.length > 0) {
      console.log(`⚠️  Nalezeny další duplicity: ${duplicates.length}`);
      
      for (const dup of duplicates) {
        console.log(`\n📌 Slug: ${dup._id} (${dup.count}x)`);
        
        // Smaž všechny události s tímto slugem
        const result = await Event.deleteMany({ slug: dup._id });
        console.log(`   ✅ Smazáno: ${result.deletedCount} událostí`);
      }
    } else {
      console.log('✅ Žádné další duplicity nenalezeny');
    }

    console.log('\n' + '='.repeat(60));
    console.log('✅ Čištění dokončeno!');
    console.log('💡 Spusťte scrapery znovu pro obnovení událostí s unikátními slugy');
    console.log('='.repeat(60));

  } catch (error) {
    console.error('❌ Kritická chyba při čištění:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('\nOdpojen od MongoDB');
  }
}

// Spusť čištění
removeDuplicates();
