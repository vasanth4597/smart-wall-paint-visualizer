const mongoose = require('mongoose');

const recommendationSchema = new mongoose.Schema(
  {
    designName: { type: String, required: true },
    primaryColor: { type: String, required: true },
    primaryHex: { type: String, required: true },
    secondaryColor: { type: String, default: '' },
    secondaryHex: { type: String, default: '' },
    accentColor: { type: String, default: '' },
    accentHex: { type: String, default: '' },
    finish: { type: String, default: 'Matte' },
    style: { type: String, default: '' },
    explanation: { type: String, default: '' },
    catalogueMatch: {
      matched: { type: Boolean, default: false },
      colorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Color' },
      name: { type: String, default: '' },
      hexCode: { type: String, default: '' },
    },
  },
  { _id: false }
);

const generatedDesignSchema = new mongoose.Schema(
  {
    designVersion: { type: Number, default: 1 },
    generatedImageUrl: { type: String, required: true },
    originalImageUrl: { type: String, required: true },
    designName: { type: String, default: 'AI Room Makeover' },
    description: { type: String, default: '' },
    suggestedColors: [
      {
        name: String,
        hexCode: String,
        role: String,
      },
    ],
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    imageUrl: { type: String, default: '' },
    recommendations: [recommendationSchema],
    generatedDesign: { type: generatedDesignSchema, default: undefined },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const aiConversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
    },
    title: {
      type: String,
      default: 'New Design Consultation',
      trim: true,
    },
    activeImageUrl: {
      type: String,
      default: '',
    },
    analysis: {
      roomType: { type: String, default: '' },
      existingWallColors: { type: [String], default: [] },
      furnitureColors: { type: [String], default: [] },
      flooringColors: { type: [String], default: [] },
      lighting: { type: String, default: '' },
      interiorStyle: { type: String, default: '' },
      dominantColors: { type: [String], default: [] },
      accentOpportunities: { type: String, default: '' },
      summary: { type: String, default: '' },
      wallRegions: { type: Array, default: [] },
      excludeRegions: { type: Array, default: [] },
    },
    recommendations: [recommendationSchema],
    generatedDesigns: [generatedDesignSchema],
    messages: [messageSchema],
  },
  { timestamps: true }
);

aiConversationSchema.index({ userId: 1, updatedAt: -1 });

module.exports = mongoose.model('AiConversation', aiConversationSchema);
