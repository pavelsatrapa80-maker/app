import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  slug: { type: String, required: true, unique: true },
  description: { type: String },
  startAt: { type: Date, required: true },
  endAt: { type: Date },
  isAllDay: { type: Boolean, default: false },
  
  // Lokace
  venueName: { type: String },
  address: { type: String },
  city: { type: String, default: 'Havlíčkův Brod' },
  lat: { type: Number },
  lng: { type: Number },
  isOnline: { type: Boolean, default: false },
  
  // Info
  price: { type: Number }, // null = neuvedeno, 0 = zdarma
  currency: { type: String, default: 'CZK' },
  ticketUrl: { type: String },
  imageUrl: { type: String },
  sourceUrl: { type: String }, // Volitelné - ne všechny události mají sourceUrl
  sourceType: { type: String, required: true }, // "RSS" | "ICAL" | "SCRAPER" | "MANUAL"
  sourceName: { type: String },
  
  // Kategorie
  category: { type: String, default: 'ostatní' },
  // hodnoty: hudba | divadlo | sport | vzdělání | pro-deti | komunita | kultura | gastro | ostatní
  
  // Organizátor
  organizerName: { type: String },
  organizerEmail: { type: String },
  organizerPhone: { type: String },
  organizerWeb: { type: String },
  
  // Deduplication
  hash: { type: String, required: true, unique: true },
  
  // Status
  status: { type: String, default: 'active' }, // active | cancelled | postponed
  
  // Monetizace (připravit pole, nepoužívat v fázi 1)
  isBoosted: { type: Boolean, default: false },
}, {
  timestamps: true,
});

// Text index pro vyhledávání
eventSchema.index({ title: 'text', description: 'text' });
eventSchema.index({ startAt: 1 });
eventSchema.index({ city: 1, startAt: 1 });
eventSchema.index({ category: 1 });
eventSchema.index({ hash: 1 });

export default mongoose.models.Event || mongoose.model('Event', eventSchema);
