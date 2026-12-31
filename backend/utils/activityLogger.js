const Activity = require('../models/Activity');

async function logActivity({ userId, activityType, description, projectId = undefined }) {
  try {
    if (!userId) return;
    await Activity.create({
      userId,
      activityType,
      description,
      projectId,
    });
  } catch (err) {

    if (process.env.NODE_ENV !== 'test') {
      console.warn('[ActivityLogger]', err.message);
    }
  }
}

module.exports = { logActivity };
