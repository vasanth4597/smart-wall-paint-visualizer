const Color = require('../models/Color');
const { sendSuccess, sendError } = require('../utils/apiResponse');

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.substring(0, 2), 16),
    g: parseInt(clean.substring(2, 4), 16),
    b: parseInt(clean.substring(4, 6), 16),
  };
}

async function getColors(req, res, next) {
  try {
    const { category, search, brand, finish, includeInactive } = req.query;
    const query = {};

    if (includeInactive !== 'true') {
      query.isActive = true;
    }
    if (category && category !== 'All') {
      query.category = category;
    }
    if (brand) {
      query.brand = { $regex: brand, $options: 'i' };
    }
    if (finish) {
      query.finishes = finish;
    }
    if (search && search.trim()) {
      const regex = { $regex: search.trim(), $options: 'i' };
      query.$or = [{ name: regex }, { hexCode: regex }, { brand: regex }];
    }

    const colors = await Color.find(query).sort({ category: 1, name: 1 });
    return sendSuccess(res, 200, 'Colors retrieved.', { colors });
  } catch (err) {
    next(err);
  }
}

async function getColorById(req, res, next) {
  try {
    const color = await Color.findById(req.params.id);
    if (!color) {
      return sendError(res, 404, 'Color not found.');
    }
    return sendSuccess(res, 200, 'Color retrieved.', { color });
  } catch (err) {
    next(err);
  }
}

async function createColor(req, res, next) {
  try {
    const { name, hexCode, brand, category, finishes, description, isActive } = req.body;
    const normalizedHex = hexCode.toUpperCase();
    const rgb = hexToRgb(normalizedHex);

    const color = await Color.create({
      name,
      hexCode: normalizedHex,
      rgb,
      brand: brand || 'Atelier Pigments (Sample)',
      category,
      finishes: Array.isArray(finishes) && finishes.length
        ? finishes
        : ['Matte', 'Eggshell', 'Satin', 'Semi-Gloss'],
      description: description || '',
      isActive: isActive !== undefined ? isActive : true,
    });

    return sendSuccess(res, 201, 'Color created successfully.', { color });
  } catch (err) {
    next(err);
  }
}

async function updateColor(req, res, next) {
  try {
    const color = await Color.findById(req.params.id);
    if (!color) {
      return sendError(res, 404, 'Color not found.');
    }

    const { name, hexCode, brand, category, finishes, description, isActive } = req.body;
    if (name !== undefined) color.name = name;
    if (hexCode !== undefined) {
      color.hexCode = hexCode.toUpperCase();
      color.rgb = hexToRgb(color.hexCode);
    }
    if (brand !== undefined) color.brand = brand;
    if (category !== undefined) color.category = category;
    if (finishes !== undefined) color.finishes = finishes;
    if (description !== undefined) color.description = description;
    if (isActive !== undefined) color.isActive = isActive;

    await color.save();
    return sendSuccess(res, 200, 'Color updated successfully.', { color });
  } catch (err) {
    next(err);
  }
}

async function deleteColor(req, res, next) {
  try {
    const color = await Color.findByIdAndDelete(req.params.id);
    if (!color) {
      return sendError(res, 404, 'Color not found.');
    }
    return sendSuccess(res, 200, 'Color deleted successfully.');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getColors,
  getColorById,
  createColor,
  updateColor,
  deleteColor,
};
