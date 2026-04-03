/**
 * Migration script: Oprava duplicitních slugů v databázi
 * 
 * Tento script projde všechny události a aktualizuje jejich slug
 * s unikátním suffixem (prvních 6 znaků z hash), aby se zabránilo kolizím.
 */

import mongoose from 'mongoose';
import Event from '../lib/models/Event.js';
import { generateSlug } from '../lib/utils/eventUtils.js';

// MongoDB připojení
const MONGO_URL = process.env.MONGO_URL || 'mongodb://localhost:27017/akce_vysocina';

async function fixDuplicateSlugs() {
  try {
    console.log('Připojuji se k MongoDB...');
    await mongoose.connect(MONGO_URL);
    console.log('✅ Připojeno k MongoDB\n');

    // Načti všechny události
    const events = await Event.find({});
    console.log(`Nalezeno ${events.length} událostí v databázi\n`);

    let updatedCount = 0;
    let errorCount = 0;

    for (const event of events) {
      try {
        // Vygeneruj nový slug s hash suffixem
        const newSlug = generateSlug(event.title, event.startAt, event.hash);

        // Pokud se slug nezměnil, přeskoč
        if (newSlug === event.slug) {
          continue;
        }

        // Aktualizuj slug
        await Event.updateOne(
          { _id: event._id },
          { $set: { slug: newSlug } }
        );

        updatedCount++;
        console.log(`✅ Aktualizováno: "${event.title}"`);
        console.log(`   Starý slug: ${event.slug}`);
        console.log(`   Nový slug: ${newSlug}\n`);

      } catch (error) {
        errorCount++;
        console.error(`❌ Chyba při aktualizaci události "${event.title}":`, error.message);
      }
    }

    console.log('\n' + '='.repeat(60));
    console.log(`✅ Migrace dokončena!`);
    console.log(`   Aktualizováno: ${updatedCount} událostí`);
    console.log(`   Přeskočeno (beze změny): ${events.length - updatedCount - errorCount}`);
    console.log(`   Chyb: ${errorCount}`);
    console.log('='.repeat(60));

  } catch (error) {
    console.error('❌ Kritická chyba při migraci:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('\nOdpojen od MongoDB');
  }
}

// Spusť migraci
fixDuplicateSlugs();
