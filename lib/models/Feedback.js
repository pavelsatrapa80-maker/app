import mongoose from 'mongoose';

const FeedbackSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
    unique: true,
  },
  type: {
    type: String,
    required: true,
    enum: ['event_issue', 'general_feedback'],
  },
  // Pro event_issue
  eventSlug: String,
  eventTitle: String,
  eventId: String,  // UUID události pro smazání
  issueType: {
    type: String,
    enum: ['wrong_date', 'wrong_location', 'cancelled', 'other'],
  },
  
  // Pro oba typy
  description: String,
  
  // Pro general_feedback
  rating: {
    type: Number,
    min: 1,
    max: 5,
  },
  
  // Kontakt
  email: String,
  
  // Status
  status: {
    type: String,
    enum: ['new', 'in_progress', 'resolved'],
    default: 'new',
  },
  
  // Admin poznámka
  adminNote: String,
  resolvedAt: Date,
  
  timestamp: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
});

// Indexy pro rychlé dotazy
FeedbackSchema.index({ type: 1, status: 1, timestamp: -1 });
FeedbackSchema.index({ eventSlug: 1 });
FeedbackSchema.index({ timestamp: -1 });

export default mongoose.models.Feedback || mongoose.model('Feedback', FeedbackSchema);
