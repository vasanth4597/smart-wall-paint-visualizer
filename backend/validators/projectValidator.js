const { body } = require('express-validator');

const createProjectValidation = [
  body('projectName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 120 })
    .withMessage('Project name must be between 1 and 120 characters.'),
  body('originalImageUrl')
    .notEmpty()
    .withMessage('Original room image URL is required.'),
  body('roomType').optional().trim().isLength({ max: 60 }),
  body('notes').optional().isString().isLength({ max: 2000 }),
];

const updateProjectValidation = [
  body('projectName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 120 })
    .withMessage('Project name must be between 1 and 120 characters.'),
  body('wallMasks')
    .optional()
    .isArray()
    .withMessage('wallMasks must be an array.'),
  body('selectedColors')
    .optional()
    .isArray()
    .withMessage('selectedColors must be an array.'),
  body('appliedPatterns')
    .optional()
    .isArray()
    .withMessage('appliedPatterns must be an array.'),
  body('roomType').optional().trim().isLength({ max: 60 }),
  body('notes').optional().isString().isLength({ max: 2000 }),
  body('estimate').optional().isObject(),
  body('moodboards').optional().isArray(),
];

module.exports = {
  createProjectValidation,
  updateProjectValidation,
};
