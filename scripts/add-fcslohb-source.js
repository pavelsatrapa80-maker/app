#!/usr/bin/env node

import mongoose from 'mongoose';
import ScraperSource from '../lib/models/ScraperSource.js';
import { generateId } from '../lib/utils/eventUtils.js';

async function addFCSloSource() {
  try {
    const mongoUrl = process.env.MONGO_URL || 'mongodb://localhost:27017';
    await mongoose.connect(mongoUrl);
    console.log('Connected to MongoDB');
    
    // Check if source already exists
    const existing = await ScraperSource.findOne({ 
      url: 'https://www.fcslovanhb.cz/matches.php' 
    });
    
    if (existing) {
      console.log('Source already exists:', existing.name);
      await mongoose.disconnect();
      return;
    }
    
    const source = await ScraperSource.create({
      id: generateId(),
      name: 'FC Slovan Havlíčkův Brod',
      url: 'https://www.fcslovanhb.cz/matches.php',
      type: 'SCRAPER',
      city: 'Havlíčkův Brod',
      isActive: true,
      eventsFound: 0
    });
    
    console.log('✅ Source added successfully!');
    console.log('ID:', source.id);
    console.log('Name:', source.name);
    
    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

addFCSloSource();
