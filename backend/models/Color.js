const mongoose = require('mongoose');

const colorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Color name is required'],
      trim: true,
    },
    hexCode: {
      type: String,
      required: [true, 'HEX code is required'],
      uppercase: true,
      trim: true,
      match: [/^#[0-9A-F]{6}$/, 'HEX code must be in #RRGGBB format'],
    },
    rgb: {
      r: { type: Number, required: true, min: 0, max: 255 },
      g: { type: Number, required: true, min: 0, max: 255 },
      b: { type: Number, required: true, min: 0, max: 255 },
    },
    brand: {
      type: String,
      required: [true, 'Brand/Manufacturer is required'],
      trim: true,
      default: 'Atelier Pigments (Sample)',
    },
    shadeCode: {
      type: String,
      trim: true,
      default: '',
    },
    collectionTag: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: String,
      enum: [
        'Warm',
        'Cool',
        'Neutral',
        'Pastel',
        'Accent',
        'Earth & Nature',
        'Modern Minimalism',
        'Coastal Serenity',
        'Contemporary Luxury',
        'Bold Expressions',
        'Dark & Dramatic',
        'Traditional Indian',
      ],
      required: true,
    },
    finishes: {
      type: [String],
      default: ['Matte', 'Eggshell', 'Satin', 'Semi-Gloss'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

colorSchema.index({ category: 1, isActive: 1 });
colorSchema.index({ hexCode: 1 });
colorSchema.index({ name: 'text', brand: 'text' });

module.exports = mongoose.model('Color', colorSchema);
