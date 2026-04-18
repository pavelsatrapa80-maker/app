// Update script pro úpravu testovací akce
const mongoose = require('mongoose');
const fs = require('fs');

// Load environment variables manually
const envFile = fs.readFileSync('.env', 'utf-8');
const envVars = {};
envFile.split('\n').forEach(line => {
  const [key, ...valueParts] = line.split('=');
  if (key && valueParts.length > 0) {
    envVars[key.trim()] = valueParts.join('=').trim();
  }
});

const MONGO_URL = envVars.MONGO_URL;
const DB_NAME = envVars.DB_NAME || 'akce_vysocina';

// Event schema
const eventSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  description: { type: String },
  startAt: { type: Date, required: true },
  endAt: { type: Date },
  venueName: { type: String },
  city: { type: String, required: true },
  sourceUrl: { type: String },
  imageUrl: { type: String },
  category: { type: String, default: 'ostatní' },
  hash: { type: String },
  status: { type: String, default: 'active' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

async function updateTestEvent() {
  try {
    console.log('🔌 Připojování k MongoDB...');
    await mongoose.connect(MONGO_URL, {
      dbName: DB_NAME,
    });
    console.log('✅ Připojeno k MongoDB');

    const Event = mongoose.model('Event', eventSchema);

    // Najít testovací akci
    const event = await Event.findOne({ slug: 'detsky-sportovni-den-nf-fotbal-pomaha' });
    
    if (!event) {
      console.log('❌ Akce nebyla nalezena');
      return;
    }

    console.log('\n📋 Původní hodnoty:');
    console.log(`   Začátek: ${event.startAt}`);
    console.log(`   Konec: ${event.endAt}`);
    console.log(`   Obrázek: ${event.imageUrl}`);

    // Aktualizovat časy (posun o 2 hodiny)
    // NOVÉ: 2026-05-01 10:00-14:00 (původně 08:00-12:00)
    const newStartAt = new Date('2026-05-01T10:00:00+02:00');
    const newEndAt = new Date('2026-05-01T14:00:00+02:00');
    
    // Obrázek z produkce - použijeme kvalitní stock foto pro dětskou sportovní akci
    const newImageUrl = 'https://images.unsplash.com/photo-1517164850305-99a3e65bb47e?w=800'; // Dočasný - uživatel dodá produkční URL
    
    // Update
    await Event.updateOne(
      { slug: 'detsky-sportovni-den-nf-fotbal-pomaha' },
      {
        startAt: newStartAt,
        endAt: newEndAt,
        imageUrl: newImageUrl,
        updatedAt: new Date()
      }
    );

    console.log('\n✅ Akce aktualizována:');
    console.log(`   Nový začátek: ${newStartAt.toLocaleString('cs-CZ')} (10:00)`);
    console.log(`   Nový konec: ${newEndAt.toLocaleString('cs-CZ')} (14:00)`);
    console.log(`   Nový obrázek: ${newImageUrl}`);
    console.log('\n🌐 URL: http://localhost:3000/akce/detsky-sportovni-den-nf-fotbal-pomaha');

  } catch (error) {
    console.error('❌ Chyba:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Odpojeno od MongoDB');
  }
}

updateTestEvent();
