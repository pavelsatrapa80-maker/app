import mongoose from 'mongoose';

const actionTipSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
    unique: true
  },
  title: {
    type: String,
    required: true
  },
  emoji: {
    type: String,
    required: true
  },
  filter: {
    type: {
      type: String,
      enum: ['category', 'date_range', 'custom'],
      required: true
    },
    categories: [String],
    dateRange: String, // 'tomorrow', 'this_weekend', 'next_weekend'
    customQuery: Object
  },
  order: {
    type: Number,
    required: true,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

export default mongoose.models.ActionTip || mongoose.model('ActionTip', actionTipSchema);
