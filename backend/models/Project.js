const mongoose = require('mongoose');

const pointSchema = new mongoose.Schema(
  {
    x: { type: Number, required: true },
    y: { type: Number, required: true },
  },
  { _id: false }
);

const wallMaskSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, default: 'Wall Region' },
    type: { type: String, enum: ['polygon', 'brush'], required: true },
    mode: { type: String, enum: ['add', 'subtract'], default: 'add' },
    points: [pointSchema],
    closed: { type: Boolean, default: true },
    brushMaskDataUrl: { type: String, default: '' },
    brushSize: { type: Number, default: 28 },
    colorHex: { type: String, default: '' },
    colorName: { type: String, default: '' },
  },
  { _id: false }
);

const selectedColorSchema = new mongoose.Schema(
  {
    regionId: { type: String, default: 'all' },
    colorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Color' },
    name: { type: String, default: '' },
    hexCode: { type: String, required: true },
    finish: { type: String, default: 'Matte' },
    opacity: { type: Number, default: 0.85, min: 0, max: 1 },
    blendMode: { type: String, enum: ['multiply', 'color'], default: 'color' },
  },
  { _id: false }
);

const appliedPatternSchema = new mongoose.Schema(
  {
    regionId: { type: String, default: 'all' },
    patternId: { type: mongoose.Schema.Types.ObjectId, ref: 'Pattern' },
    name: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    scale: { type: Number, default: 1.0 },
    rotation: { type: Number, default: 0 },
    opacity: { type: Number, default: 0.75, min: 0, max: 1 },
  },
  { _id: false }
);

const aiDesignVersionSchema = new mongoose.Schema(
  {
    designVersion: { type: Number, required: true },
    generatedImageUrl: { type: String, required: true },
    originalImageUrl: { type: String, required: true },
    designName: { type: String, default: 'AI Concept' },
    description: { type: String, default: '' },
    suggestedColors: [
      {
        name: String,
        hexCode: String,
        role: String,
      },
    ],
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'AiConversation' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const designVersionSchema = new mongoose.Schema(
  {
    versionNumber: { type: Number, required: true },
    label: { type: String, default: 'Snapshot' },
    finalImageUrl: { type: String, default: '' },
    wallMasks: [wallMaskSchema],
    selectedColors: [selectedColorSchema],
    appliedPatterns: [appliedPatternSchema],
    editorSettings: {
      blendMode: { type: String, enum: ['multiply', 'color'], default: 'color' },
      opacity: { type: Number, default: 0.85 },
      brightness: { type: Number, default: 0 },
      saturation: { type: Number, default: 0 },
      finish: { type: String, default: 'Matte' },
    },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const estimateSchema = new mongoose.Schema(
  {
    unit: { type: String, enum: ['ft', 'm'], default: 'ft' },
    wallWidth: { type: Number, default: 12 },
    wallHeight: { type: Number, default: 10 },
    wallCount: { type: Number, default: 4 },
    doors: { type: Number, default: 1 },
    windows: { type: Number, default: 2 },
    coats: { type: Number, default: 2 },
    coveragePerLitre: { type: Number, default: 120 },
    includePrimer: { type: Boolean, default: true },
    paintPricePerLitre: { type: Number, default: 480 },
    primerPricePerLitre: { type: Number, default: 260 },
    labourCostPerUnitArea: { type: Number, default: 12 },
    currency: { type: String, default: 'INR' },
    totalWallArea: { type: Number, default: 0 },
    excludedArea: { type: Number, default: 0 },
    paintableArea: { type: Number, default: 0 },
    paintLitres: { type: Number, default: 0 },
    primerLitres: { type: Number, default: 0 },
    materialCost: { type: Number, default: 0 },
    labourCost: { type: Number, default: 0 },
    totalBudget: { type: Number, default: 0 },
  },
  { _id: false }
);

const moodboardSchema = new mongoose.Schema(
  {
    title: { type: String, default: 'Moodboard' },
    style: { type: String, default: 'Contemporary' },
    wallColors: [{ name: String, hexCode: String, role: String }],
    accentColors: [{ name: String, hexCode: String }],
    textures: [String],
    flooring: { type: String, default: '' },
    furniture: { type: String, default: '' },
    lighting: { type: String, default: '' },
    rationale: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const projectSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    projectName: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      maxlength: [120, 'Project name cannot exceed 120 characters'],
      default: 'Untitled Room',
    },
    roomType: {
      type: String,
      trim: true,
      default: 'Living Room',
    },
    notes: {
      type: String,
      maxlength: 2000,
      default: '',
    },
    originalImageUrl: {
      type: String,
      required: [true, 'Original room image URL is required'],
    },
    originalWidth: {
      type: Number,
      default: 0,
    },
    originalHeight: {
      type: Number,
      default: 0,
    },
    finalImageUrl: {
      type: String,
      default: '',
    },
    wallMasks: [wallMaskSchema],
    selectedColors: [selectedColorSchema],
    appliedPatterns: [appliedPatternSchema],
    editorSettings: {
      blendMode: { type: String, enum: ['multiply', 'color'], default: 'color' },
      opacity: { type: Number, default: 0.85, min: 0, max: 1 },
      brightness: { type: Number, default: 0, min: -50, max: 50 },
      saturation: { type: Number, default: 0, min: -50, max: 50 },
      finish: { type: String, default: 'Matte' },
    },
    versions: [designVersionSchema],
    estimate: estimateSchema,
    moodboards: [moodboardSchema],
    aiDesigns: [aiDesignVersionSchema],
  },
  { timestamps: true }
);

projectSchema.index({ userId: 1, updatedAt: -1 });
projectSchema.index({ projectName: 'text' });

module.exports = mongoose.model('Project', projectSchema);
