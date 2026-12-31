const Scene3d = require('../models/Scene3d');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { logActivity } = require('../utils/activityLogger');

async function listScenes(req, res, next) {
  try {
    const scenes = await Scene3d.find({ userId: req.user._id }).sort({ updatedAt: -1 }).limit(30);
    return sendSuccess(res, 200, '3D scenes retrieved.', { scenes });
  } catch (err) {
    next(err);
  }
}

async function createScene(req, res, next) {
  try {
    const scene = await Scene3d.create({
      userId: req.user._id,
      name: req.body.name || `${req.body.template || 'Living Room'} Study`,
      template: req.body.template || 'Living Room',
      primaryWallHex: req.body.primaryWallHex || '#777B60',
      accentWallHex: req.body.accentWallHex || '#B86F50',
      ceilingHex: req.body.ceilingHex || '#FAF9F6',
      floorMaterial: req.body.floorMaterial || 'oak',
      wallFinish: req.body.wallFinish || 'Matte',
      lightingMode: req.body.lightingMode || 'Golden Hour',
      lightIntensity: typeof req.body.lightIntensity === 'number' ? req.body.lightIntensity : 1.0,
      colorTemp: typeof req.body.colorTemp === 'number' ? req.body.colorTemp : 4200,
      ambientLevel: typeof req.body.ambientLevel === 'number' ? req.body.ambientLevel : 0.55,
      exposure: typeof req.body.exposure === 'number' ? req.body.exposure : 1.05,
      furniture: Array.isArray(req.body.furniture) ? req.body.furniture : [],
    });

    await logActivity({
      userId: req.user._id,
      activityType: 'SCENE_3D_SAVED',
      description: `Saved 3D room configuration "${scene.name}".`,
    });

    return sendSuccess(res, 201, '3D scene saved.', { scene });
  } catch (err) {
    next(err);
  }
}

async function updateScene(req, res, next) {
  try {
    const scene = await Scene3d.findById(req.params.id);
    if (!scene) return sendError(res, 404, '3D scene not found.');
    if (scene.userId.toString() !== req.user._id.toString()) {
      return sendError(res, 403, 'Access denied.');
    }

    const allowed = [
      'name',
      'template',
      'primaryWallHex',
      'accentWallHex',
      'ceilingHex',
      'floorMaterial',
      'wallFinish',
      'lightingMode',
      'lightIntensity',
      'colorTemp',
      'ambientLevel',
      'exposure',
      'furniture',
    ];
    for (const key of allowed) {
      if (req.body[key] !== undefined) scene[key] = req.body[key];
    }
    await scene.save();
    return sendSuccess(res, 200, '3D scene updated.', { scene });
  } catch (err) {
    next(err);
  }
}

async function deleteScene(req, res, next) {
  try {
    const scene = await Scene3d.findById(req.params.id);
    if (!scene) return sendError(res, 404, '3D scene not found.');
    if (scene.userId.toString() !== req.user._id.toString()) {
      return sendError(res, 403, 'Access denied.');
    }
    await scene.deleteOne();
    return sendSuccess(res, 200, '3D scene deleted.');
  } catch (err) {
    next(err);
  }
}

module.exports = { listScenes, createScene, updateScene, deleteScene };
