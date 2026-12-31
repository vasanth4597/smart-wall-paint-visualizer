const Pattern = require('../models/Pattern');
const { saveImageBuffer } = require('../services/storageService');
const { sendSuccess, sendError } = require('../utils/apiResponse');

async function getPatterns(req, res, next) {
  try {
    const { category, search, includeInactive } = req.query;
    const query = {};

    if (includeInactive !== 'true') {
      query.isActive = true;
    }
    if (category && category !== 'All') {
      query.category = category;
    }
    if (search && search.trim()) {
      const regex = { $regex: search.trim(), $options: 'i' };
      query.$or = [{ name: regex }, { description: regex }];
    }

    const patterns = await Pattern.find(query).sort({ category: 1, name: 1 });
    return sendSuccess(res, 200, 'Patterns retrieved.', { patterns });
  } catch (err) {
    next(err);
  }
}

async function createPattern(req, res, next) {
  try {
    let imageUrl = req.body.imageUrl;
    if (req.file) {
      const uploaded = await saveImageBuffer(
        req.file.buffer,
        req.file.mimetype,
        'smart-wall/patterns'
      );
      imageUrl = uploaded.url;
    }

    if (!imageUrl) {
      return sendError(res, 400, 'Pattern image URL or file upload is required.');
    }

    const pattern = await Pattern.create({
      name: req.body.name,
      description: req.body.description || '',
      category: req.body.category,
      imageUrl,
      scale: req.body.scale || 1.0,
      rotation: req.body.rotation || 0,
      opacity: req.body.opacity !== undefined ? req.body.opacity : 0.75,
      isActive: req.body.isActive !== undefined ? req.body.isActive : true,
    });

    return sendSuccess(res, 201, 'Pattern created successfully.', { pattern });
  } catch (err) {
    next(err);
  }
}

async function updatePattern(req, res, next) {
  try {
    const pattern = await Pattern.findById(req.params.id);
    if (!pattern) {
      return sendError(res, 404, 'Pattern not found.');
    }

    if (req.file) {
      const uploaded = await saveImageBuffer(
        req.file.buffer,
        req.file.mimetype,
        'smart-wall/patterns'
      );
      pattern.imageUrl = uploaded.url;
    } else if (req.body.imageUrl !== undefined) {
      pattern.imageUrl = req.body.imageUrl;
    }

    const fields = ['name', 'description', 'category', 'scale', 'rotation', 'opacity', 'isActive'];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        pattern[f] = req.body[f];
      }
    }

    await pattern.save();
    return sendSuccess(res, 200, 'Pattern updated successfully.', { pattern });
  } catch (err) {
    next(err);
  }
}

async function deletePattern(req, res, next) {
  try {
    const pattern = await Pattern.findByIdAndDelete(req.params.id);
    if (!pattern) {
      return sendError(res, 404, 'Pattern not found.');
    }
    return sendSuccess(res, 200, 'Pattern deleted successfully.');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPatterns,
  createPattern,
  updatePattern,
  deletePattern,
};
