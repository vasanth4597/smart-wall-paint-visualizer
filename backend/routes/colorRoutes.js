const express = require('express');
const {
  getColors,
  getColorById,
  createColor,
  updateColor,
  deleteColor,
} = require('../controllers/colorController');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const { colorValidation } = require('../validators/catalogValidator');

const router = express.Router();

router.get('/', getColors);
router.get('/:id', getColorById);

router.post('/', protect, authorize('admin'), colorValidation, validateRequest, createColor);
router.put('/:id', protect, authorize('admin'), updateColor);
router.delete('/:id', protect, authorize('admin'), deleteColor);

module.exports = router;
