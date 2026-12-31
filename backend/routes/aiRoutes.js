const express = require('express');
const { body } = require('express-validator');
const {
  chat,
  analyzeRoom,
  getRecommendations,
  generateDesign,
  listConversations,
  getConversation,
  deleteConversation,
  getStatus,
  consultant,
  generateMoodboard,
} = require('../controllers/aiController');
const { protect } = require('../middleware/auth');
const { uploadImage } = require('../middleware/upload');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.post(
  '/chat',
  [body('message').trim().notEmpty().withMessage('Message cannot be empty.')],
  validateRequest,
  chat
);

router.get('/status', getStatus);
router.post('/consultant', consultant);
router.post('/moodboard', generateMoodboard);
router.post('/analyze-room', uploadImage.single('image'), analyzeRoom);
router.post('/recommendations', getRecommendations);
router.post('/generate-design', generateDesign);

router.get('/conversations', listConversations);
router.get('/conversations/:id', getConversation);
router.delete('/conversations/:id', deleteConversation);

module.exports = router;
