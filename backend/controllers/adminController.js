const User = require('../models/User');
const Project = require('../models/Project');
const Color = require('../models/Color');
const Pattern = require('../models/Pattern');
const AiConversation = require('../models/AiConversation');
const Activity = require('../models/Activity');
const { sendSuccess, sendError } = require('../utils/apiResponse');

async function getDashboard(req, res, next) {
  try {
    const [
      totalUsers,
      activeUsers,
      totalProjects,
      totalUploadedImages,
      activeColors,
      totalPatterns,
      aiUsageCount,
      recentActivities,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      Project.countDocuments(),
      Project.countDocuments({ originalImageUrl: { $exists: true, $ne: '' } }),
      Color.countDocuments({ isActive: true }),
      Pattern.countDocuments({ isActive: true }),
      AiConversation.countDocuments(),
      Activity.find()
        .sort({ timestamp: -1 })
        .limit(12)
        .populate('userId', 'name email role'),
    ]);

    return sendSuccess(res, 200, 'Admin dashboard metrics retrieved.', {
      stats: {
        totalUsers,
        activeUsers,
        totalUploadedImages,
        totalProjects,
        activeColors,
        totalPatterns,
        aiUsageCount,
      },
      recentActivities,
    });
  } catch (err) {
    next(err);
  }
}

async function getUsers(req, res, next) {
  try {
    const { search = '' } = req.query;
    const query = {};
    if (search.trim()) {
      const regex = { $regex: search.trim(), $options: 'i' };
      query.$or = [{ name: regex }, { email: regex }];
    }

    const users = await User.find(query).sort({ createdAt: -1 }).lean();

    const projectCounts = await Project.aggregate([
      { $group: { _id: '$userId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(projectCounts.map((c) => [c._id.toString(), c.count]));

    const enriched = users.map((u) => ({
      id: u._id,
      _id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      createdAt: u.createdAt,
      projectCount: countMap.get(u._id.toString()) || 0,
    }));

    return sendSuccess(res, 200, 'Users retrieved.', { users: enriched });
  } catch (err) {
    next(err);
  }
}

async function toggleUserStatus(req, res, next) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return sendError(res, 404, 'User not found.');
    }

    if (user._id.toString() === req.user._id.toString()) {
      return sendError(res, 400, 'You cannot deactivate your own admin account.');
    }

    user.isActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : !user.isActive;
    await user.save();

    return sendSuccess(res, 200, `User ${user.isActive ? 'activated' : 'deactivated'} successfully.`, {
      user: user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
}

async function getAnalytics(req, res, next) {
  try {
    const [
      colorsByCategory,
      patternsByCategory,
      projectsPerDay,
      popularColors,
      popularRoomTypes,
      popularFinishes,
      aiActivities,
    ] = await Promise.all([
      Color.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Pattern.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Project.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 14 },
      ]),
      Project.aggregate([
        { $unwind: '$selectedColors' },
        {
          $group: {
            _id: '$selectedColors.name',
            hexCode: { $first: '$selectedColors.hexCode' },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
      Project.aggregate([
        { $group: { _id: { $ifNull: ['$roomType', 'Living Room'] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Project.aggregate([
        { $group: { _id: { $ifNull: ['$editorSettings.finish', 'Matte'] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Activity.aggregate([
        { $match: { activityType: { $regex: '^AI_' } } },
        { $group: { _id: '$activityType', count: { $sum: 1 } } },
      ]),
    ]);

    return sendSuccess(res, 200, 'Analytics retrieved.', {
      colorsByCategory,
      patternsByCategory,
      projectsPerDay,
      popularColors,
      popularRoomTypes,
      popularFinishes,
      aiActivities,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboard,
  getUsers,
  toggleUserStatus,
  getAnalytics,
};
