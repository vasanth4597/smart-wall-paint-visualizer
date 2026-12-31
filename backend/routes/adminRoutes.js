const express = require('express');
const {
  getDashboard,
  getUsers,
  toggleUserStatus,
  getAnalytics,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/dashboard', getDashboard);
router.get('/users', getUsers);
router.patch('/users/:id/status', toggleUserStatus);
router.get('/analytics', getAnalytics);

module.exports = router;
