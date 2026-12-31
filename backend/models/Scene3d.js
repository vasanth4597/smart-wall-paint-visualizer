const mongoose = require('mongoose');

const furnitureItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: { type: String, required: true },
    label: { type: String, default: '' },
    x: { type: Number, default: 0 },
    z: { type: Number, default: 0 },
    rotationY: { type: Number, default: 0 },
    colorHex: { type: String, default: '#C5AD8D' },
  },
  { _id: false }
);

const scene3dSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      default: 'Untitled 3D Scene',
    },
    template: {
      type: String,
      enum: ['Living Room', 'Bedroom', 'Kitchen', 'Dining Room', 'Study Room', 'Office', 'Hallway'],
      default: 'Living Room',
    },
    primaryWallHex: { type: String, default: '#777B60' },
    accentWallHex: { type: String, default: '#B86F50' },
    ceilingHex: { type: String, default: '#FAF9F6' },
    floorMaterial: { type: String, default: 'oak' },
    wallFinish: { type: String, default: 'Matte' },
    lightingMode: { type: String, default: 'Golden Hour' },
    lightIntensity: { type: Number, default: 1.0 },
    colorTemp: { type: Number, default: 4200 },
    ambientLevel: { type: Number, default: 0.55 },
    exposure: { type: Number, default: 1.05 },
    furniture: [furnitureItemSchema],
  },
  { timestamps: true }
);

scene3dSchema.index({ userId: 1, updatedAt: -1 });

module.exports = mongoose.model('Scene3d', scene3dSchema);
