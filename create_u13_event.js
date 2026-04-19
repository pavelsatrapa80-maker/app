// Test script pro vytvoření akce "U13 Liga žákyň, 2. kolo"
const mongoose = require('mongoose');
const fs = require('fs');

// Load environment variables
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
  organizerName: { type: String },
  organizerWeb: { type: String },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

async function createU13Event() {
  try {
    console.log('🔌 Připojování k MongoDB...');
    await mongoose.connect(MONGO_URL, { dbName: DB_NAME });
    console.log('✅ Připojeno k MongoDB');

    const Event = mongoose.model('Event', eventSchema);

    const testEvent = {
      id: 'test-u13-liga-zakyn-2-kolo',
      title: 'U13 Liga žákyň, 2. kolo - Softball',
      slug: 'u13-liga-zakyn-2-kolo',
      description: 'Sledujte 2. kolo ligy žákyň U13 na Hippos stadium v Havlíčkově Brodě. Turnaj softballu pro mladé hráčky.',
      startAt: new Date('2026-05-02T10:00:00+02:00'),
      endAt: new Date('2026-05-02T16:00:00+02:00'),
      venueName: 'Hippos stadium',
      city: 'Havlíčkův Brod',
      sourceUrl: 'https://www.softball.cz/turnaje/4638',
      imageUrl: 'https://images.unsplash.com/photo-1566577739112-5180d4bf9390?w=800', // Softball image
      category: 'sport',
      hash: 'test-u13-liga-zakyn-2-kolo-hash',
      status: 'active',
      organizerName: 'Hippos Havlíčkův Brod',
      organizerWeb: 'https://hrosihb.cz/'
    };

    // Zkontrolovat, zda akce již existuje
    const existing = await Event.findOne({ slug: testEvent.slug });
    if (existing) {
      console.log('⚠️  Akce již existuje. Aktualizuji...');
      await Event.updateOne({ slug: testEvent.slug }, testEvent);
      console.log('✅ Akce aktualizována');
    } else {
      await Event.create(testEvent);
      console.log('✅ Testovací akce vytvořena');
    }

    console.log('\n📋 Detail akce:');
    console.log(`   Název: ${testEvent.title}`);
    console.log(`   Slug: ${testEvent.slug}`);
    console.log(`   Datum: ${testEvent.startAt.toLocaleString('cs-CZ')}`);
    console.log(`   Místo: ${testEvent.venueName}, ${testEvent.city}`);
    console.log(`   Kategorie: ${testEvent.category}`);
    console.log(`   Organizátor: ${testEvent.organizerName}`);
    console.log(`\n🌐 URL: http://localhost:3000/akce/${testEvent.slug}`);
    console.log('\n✅ Pro testování JSON-LD otevřete tuto URL a zkontrolujte HTML source');

  } catch (error) {
    console.error('❌ Chyba:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Odpojeno od MongoDB');
  }
}

createU13Event();
