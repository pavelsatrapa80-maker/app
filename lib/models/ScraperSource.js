import mongoose from 'mongoose';

const scraperSourceSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  url: { type: String, required: true, unique: true },
  type: { type: String, required: true }, // "RSS" | "ICAL" | "SCRAPER" | "API"
  config: { type: mongoose.Schema.Types.Mixed, default: {} },
  city: { type: String, default: 'Havlíčkův Brod' },
  isActive: { type: Boolean, default: true },
  lastRunAt: { type: Date },
  lastStatus: { type: String }, // "ok" | "error" | "partial"
  eventsFound: { type: Number, default: 0 },
}, {
  timestamps: true,
});

export default mongoose.models.ScraperSource || mongoose.model('ScraperSource', scraperSourceSchema);
