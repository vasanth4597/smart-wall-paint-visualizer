const express = require('express');
const {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
  logout,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');
const {
  registerValidation,
  loginValidation,
  changePasswordValidation,
  resetPasswordValidation,
} = require('../validators/authValidator');

const router = express.Router();

router.post('/register', registerValidation, validateRequest, register);
router.post('/login', loginValidation, validateRequest, login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPasswordValidation, validateRequest, resetPassword);

router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfile);
router.put('/change-password', protect, changePasswordValidation, validateRequest, changePassword);
router.post('/logout', protect, logout);

module.exports = router;
