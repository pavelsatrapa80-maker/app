// Test script pro vložení testovací akce "DĚTSKÝ SPORTOVNÍ DEN S NF FOTBAL POMÁHÁ"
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

async function createTestEvent() {
  try {
    console.log('🔌 Připojování k MongoDB...');
    await mongoose.connect(MONGO_URL, {
      dbName: DB_NAME,
    });
    console.log('✅ Připojeno k MongoDB');

    const Event = mongoose.model('Event', eventSchema);

    // Vytvořit testovací akci podle zadání
    const testEvent = {
      id: 'test-detsky-sportovni-den',
      title: 'DĚTSKÝ SPORTOVNÍ DEN S NF FOTBAL POMÁHÁ',
      slug: 'detsky-sportovni-den-nf-fotbal-pomaha',
      description: 'Charitativní sportovní den pro děti s NF Fotbal pomáhá. Dopolední program plný zábavy a sportu.',
      startAt: new Date('2026-05-01T08:00:00+02:00'),
      endAt: new Date('2026-05-01T12:00:00+02:00'),
      venueName: 'Areál Psychiatrické nemocnice',
      city: 'Havlíčkův Brod',
      sourceUrl: 'https://akcevysocina.cz',
      imageUrl: 'https://images.unsplash.com/photo-1517164850305-99a3e65bb47e?w=800',
      category: 'pro-deti',
      hash: 'test-hash-detsky-sportovni-den',
      status: 'active'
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
    console.log(`\n🌐 URL: http://localhost:3000/akce/${testEvent.slug}`);
    console.log('\n✅ Pro testování JSON-LD otevřete tuto URL a zkontrolujte HTML source (View Page Source)');

  } catch (error) {
    console.error('❌ Chyba:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Odpojeno od MongoDB');
  }
}

createTestEvent();
