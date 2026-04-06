import { connectToDatabase } from '../lib/db.js';
import ScraperSource from '../lib/models/ScraperSource.js';
import { generateId } from '../lib/utils/eventUtils.js';

async function addFcSlovanSportmapSource() {
  try {
    await connectToDatabase();
    
    const existingSource = await ScraperSource.findOne({ 
      url: 'https://www.sportmap.cz/club/fotbal/fc-slovan-havlickuv-brod'
    });
    
    if (existingSource) {
      console.log('✓ Source already exists:', existingSource.name);
      return;
    }
    
    const newSource = await ScraperSource.create({
      id: generateId(),
      name: 'FC Slovan HB (Sportmap)',
      url: 'https://www.sportmap.cz/club/fotbal/fc-slovan-havlickuv-brod',
      type: 'SCRAPER',
      city: 'Havlíčkův Brod',
      isActive: true,
      eventsFound: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    
    console.log('✓ FC Slovan HB (Sportmap) source added successfully!');
    console.log('  ID:', newSource.id);
    console.log('  Name:', newSource.name);
    console.log('  URL:', newSource.url);
    console.log('  City:', newSource.city);
    
    process.exit(0);
  } catch (error) {
    console.error('Error adding source:', error);
    process.exit(1);
  }
}

addFcSlovanSportmapSource();
