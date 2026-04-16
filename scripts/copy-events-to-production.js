#!/usr/bin/env node

/**
 * Quick Event Copy Script
 * Kopíruje události z preview do produkce přes API
 */

const PREVIEW_URL = 'https://events-vysocina.preview.emergentagent.com';
const PRODUCTION_URL = 'https://akcevysocina.cz';
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'Zizkov2Zizkov-';

const auth = Buffer.from(`${ADMIN_USER}:${ADMIN_PASS}`).toString('base64');

async function copyEvents() {
  console.log('🚀 RYCHLÉ KOPÍROVÁNÍ UDÁLOSTÍ');
  console.log('================================\n');

  try {
    // 1. Načti události z preview
    console.log('📥 Načítám události z preview...');
    const previewResponse = await fetch(`${PREVIEW_URL}/api/events?limit=1000`);
    const previewData = await previewResponse.json();
    
    let events = [];
    if (Array.isArray(previewData)) {
      events = previewData;
    } else if (previewData.events && Array.isArray(previewData.events)) {
      events = previewData.events;
    }
    
    console.log(`✅ Načteno ${events.length} událostí z preview\n`);

    if (events.length === 0) {
      console.log('⚠️  Žádné události k kopírování!');
      process.exit(0);
    }

    // 2. Smaž staré události z produkce
    console.log('🗑️  Mažu staré události z produkce...');
    const deleteResponse = await fetch(`${PRODUCTION_URL}/api/admin/events/reset`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json'
      }
    });
    
    const deleteResult = await deleteResponse.json();
    console.log(`✅ Smazáno ${deleteResult.deleted || 0} starých událostí\n`);

    // 3. Nahraj nové události do produkce
    console.log('📤 Nahrávám události do produkce...');
    console.log('   (Může to trvat 1-2 minuty...)\n');
    
    let uploaded = 0;
    let failed = 0;

    for (let i = 0; i < events.length; i++) {
      const event = events[i];
      
      // Progress indicator
      if ((i + 1) % 50 === 0) {
        console.log(`   📊 Progress: ${i + 1}/${events.length} událostí...`);
      }

      try {
        const response = await fetch(`${PRODUCTION_URL}/api/admin/events`, {
          method: 'POST',
          headers: {
            'Authorization': `Basic ${auth}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            title: event.title,
            slug: event.slug,
            description: event.description,
            startAt: event.startAt,
            endAt: event.endAt,
            isAllDay: event.isAllDay,
            venueName: event.venueName,
            city: event.city,
            category: event.category,
            sourceUrl: event.sourceUrl,
            sourceName: event.sourceName,
            imageUrl: event.imageUrl,
            status: event.status || 'active'
          })
        });

        if (response.ok) {
          uploaded++;
        } else {
          failed++;
        }
      } catch (err) {
        failed++;
      }

      // Small delay to avoid overwhelming the server
      if (i % 10 === 0) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    console.log('\n================================');
    console.log('✅ KOPÍROVÁNÍ DOKONČENO!');
    console.log('================================');
    console.log(`✅ Úspěšně nahráno: ${uploaded} událostí`);
    console.log(`❌ Selhalo: ${failed} událostí`);
    console.log(`📊 Celkem: ${events.length} událostí`);
    console.log('\n🌐 Zkontrolujte: https://akcevysocina.cz/');
    console.log('================================\n');

  } catch (error) {
    console.error('\n❌ CHYBA:', error.message);
    process.exit(1);
  }
}

copyEvents();
