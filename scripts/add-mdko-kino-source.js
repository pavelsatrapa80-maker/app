#!/usr/bin/env node

import mongoose from 'mongoose';
import ScraperSource from '../lib/models/ScraperSource.js';
import { generateId } from '../lib/utils/eventUtils.js';

async function addMdkoKinoSource() {
  try {
    const mongoUrl = process.env.MONGO_URL || 'mongodb://localhost:27017';
    await mongoose.connect(mongoUrl);
    console.log('Connected to MongoDB');
    
    // Check if source already exists
    const existing = await ScraperSource.findOne({ 
      url: 'https://mdko.cz/program-kina/' 
    });
    
    if (existing) {
      console.log('Source already exists:', existing.name);
      await mongoose.disconnect();
      return;
    }
    
    const source = await ScraperSource.create({
      id: generateId(),
      name: 'MDKO Program Kina',
      url: 'https://mdko.cz/program-kina/',
      type: 'SCRAPER',
      city: 'Havlíčkův Brod',
      isActive: true,
      eventsFound: 0
    });
    
    console.log('✅ Source added successfully!');
    console.log('ID:', source.id);
    console.log('Name:', source.name);
    console.log('URL:', source.url);
    
    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

addMdkoKinoSource();
