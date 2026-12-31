const { validationResult } = require('express-validator');
const { sendError } = require('../utils/apiResponse');

function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const errors = result.array().map((item) => ({
      field: item.path,
      message: item.msg,
    }));
    return sendError(res, 400, errors[0].message || 'Validation error', errors);
  }
  next();
}

module.exports = { validateRequest };
