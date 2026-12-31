const express = require('express');
const {
  getPatterns,
  createPattern,
  updatePattern,
  deletePattern,
} = require('../controllers/patternController');
const { protect, authorize } = require('../middleware/auth');
const { uploadImage } = require('../middleware/upload');
const { validateRequest } = require('../middleware/validate');
const { patternValidation } = require('../validators/catalogValidator');

const router = express.Router();

router.get('/', getPatterns);

router.post(
  '/',
  protect,
  authorize('admin'),
  uploadImage.single('image'),
  patternValidation,
  validateRequest,
  createPattern
);
router.put('/:id', protect, authorize('admin'), uploadImage.single('image'), updatePattern);
router.delete('/:id', protect, authorize('admin'), deletePattern);

module.exports = router;
