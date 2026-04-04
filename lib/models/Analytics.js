import mongoose from 'mongoose';

const AnalyticsSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
    unique: true,
  },
  type: {
    type: String,
    required: true,
    enum: ['page_view', 'event_view', 'search', 'filter_use'],
  },
  path: String,
  eventSlug: String,
  searchQuery: String,
  filterType: String, // 'city' nebo 'category'
  filterValue: String,
  userAgent: String,
  timestamp: {
    type: Date,
    default: Date.now,
  },
  sessionId: String,
}, {
  timestamps: true,
});

// Indexy pro rychlé dotazy
AnalyticsSchema.index({ type: 1, timestamp: -1 });
AnalyticsSchema.index({ eventSlug: 1 });
AnalyticsSchema.index({ timestamp: -1 });

export default mongoose.models.Analytics || mongoose.model('Analytics', AnalyticsSchema);
