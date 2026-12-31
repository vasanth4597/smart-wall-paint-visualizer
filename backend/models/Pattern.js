const mongoose = require('mongoose');

const patternSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Pattern name is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: String,
      enum: ['Floral', 'Geometric', 'Minimalist', 'Textured', 'Concrete', 'Wood', 'Stone', 'Metallic', 'Decorative'],
      required: true,
    },
    finishType: {
      type: String,
      trim: true,
      default: 'Matte',
    },
    imageUrl: {
      type: String,
      required: [true, 'Pattern image URL is required'],
    },
    scale: {
      type: Number,
      default: 1.0,
      min: 0.2,
      max: 4.0,
    },
    rotation: {
      type: Number,
      default: 0,
      min: 0,
      max: 360,
    },
    opacity: {
      type: Number,
      default: 0.75,
      min: 0,
      max: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

patternSchema.index({ category: 1, isActive: 1 });

module.exports = mongoose.model('Pattern', patternSchema);
