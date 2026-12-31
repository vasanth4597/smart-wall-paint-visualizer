const express = require('express');
const { protect } = require('../middleware/auth');
const { listScenes, createScene, updateScene, deleteScene } = require('../controllers/scene3dController');

const router = express.Router();
router.use(protect);

router.get('/', listScenes);
router.post('/', createScene);
router.put('/:id', updateScene);
router.delete('/:id', deleteScene);

module.exports = router;
