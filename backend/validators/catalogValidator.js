const { body } = require('express-validator');

const colorValidation = [
  body('name').trim().notEmpty().withMessage('Color name is required.'),
  body('hexCode')
    .trim()
    .matches(/^#[0-9A-Fa-f]{6}$/)
    .withMessage('HEX code must be in #RRGGBB format.'),
  body('category')
    .isIn([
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
    ])
    .withMessage('Invalid color category.'),
  body('brand').optional().trim().notEmpty().withMessage('Brand cannot be empty.'),
];

const patternValidation = [
  body('name').trim().notEmpty().withMessage('Pattern name is required.'),
  body('category')
    .isIn(['Floral', 'Geometric', 'Minimalist', 'Textured', 'Concrete', 'Wood', 'Stone', 'Metallic', 'Decorative'])
    .withMessage('Invalid pattern category.'),
  body('imageUrl').optional().trim().notEmpty().withMessage('Pattern image URL is required.'),
];

module.exports = {
  colorValidation,
  patternValidation,
};
