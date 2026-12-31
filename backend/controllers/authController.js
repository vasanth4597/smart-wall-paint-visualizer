const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { logActivity } = require('../utils/activityLogger');

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return sendError(res, 409, 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'user',
    });

    const token = signToken(user);
    await logActivity({
      userId: user._id,
      activityType: 'REGISTER',
      description: `${user.name} created a Smart Wall account.`,
    });

    return sendSuccess(res, 201, 'Registration successful.', {
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');

    if (!user || !(await user.comparePassword(password))) {
      return sendError(res, 401, 'Invalid email or password.');
    }

    if (!user.isActive) {
      return sendError(res, 403, 'Your account is deactivated. Contact support.');
    }

    const token = signToken(user);
    await logActivity({
      userId: user._id,
      activityType: 'LOGIN',
      description: `${user.name} signed in.`,
    });

    return sendSuccess(res, 200, 'Login successful.', {
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
}

async function getProfile(req, res, next) {
  try {
    const user = await User.findById(req.user._id).populate('favorites');
    if (!user) {
      return sendError(res, 404, 'User not found.');
    }
    return sendSuccess(res, 200, 'Profile retrieved.', {
      user: user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const { name, avatar, favoriteColorId } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) {
      return sendError(res, 404, 'User not found.');
    }

    if (typeof name === 'string' && name.trim().length >= 2) {
      user.name = name.trim();
    }
    if (typeof avatar === 'string') {
      user.avatar = avatar.trim();
    }
    if (favoriteColorId) {
      const exists = user.favorites.some((id) => id.toString() === favoriteColorId);
      if (exists) {
        user.favorites = user.favorites.filter((id) => id.toString() !== favoriteColorId);
      } else {
        user.favorites.push(favoriteColorId);
      }
    }

    await user.save();
    await user.populate('favorites');

    return sendSuccess(res, 200, 'Profile updated.', {
      user: user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user || !(await user.comparePassword(currentPassword))) {
      return sendError(res, 400, 'Current password is incorrect.');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();

    return sendSuccess(res, 200, 'Password updated successfully.');
  } catch (err) {
    next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    if (!email) {
      return sendError(res, 400, 'Email is required.');
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {

      return sendSuccess(
        res,
        200,
        'If an account exists with that email, a password reset token has been generated.'
      );
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const responseData =
      env.nodeEnv === 'production'
        ? null
        : { resetToken: rawToken, expiresInMinutes: 30 };

    return sendSuccess(
      res,
      200,
      'If an account exists with that email, a password reset token has been generated.',
      responseData
    );
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, newPassword } = req.body;
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+resetPasswordToken +resetPasswordExpires');

    if (!user) {
      return sendError(res, 400, 'Password reset token is invalid or has expired.');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    return sendSuccess(res, 200, 'Password has been reset successfully. You can now sign in.');
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    if (req.user) {
      await logActivity({
        userId: req.user._id,
        activityType: 'LOGOUT',
        description: `${req.user.name} signed out.`,
      });
    }
    return sendSuccess(res, 200, 'Logged out successfully.');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
  logout,
};
