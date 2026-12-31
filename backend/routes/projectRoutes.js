const express = require('express');
const {
  uploadRoomImage,
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  duplicateProject,
  exportProject,
  saveVersion,
  restoreVersion,
  deleteProject,
} = require('../controllers/projectController');
const { protect } = require('../middleware/auth');
const { uploadImage } = require('../middleware/upload');
const { validateRequest } = require('../middleware/validate');
const {
  createProjectValidation,
  updateProjectValidation,
} = require('../validators/projectValidator');

const router = express.Router();

router.use(protect);

router.post('/upload', uploadImage.single('image'), uploadRoomImage);
router.post('/', createProjectValidation, validateRequest, createProject);
router.get('/', getProjects);
router.get('/:id', getProjectById);
router.put('/:id', updateProjectValidation, validateRequest, updateProject);
router.post('/:id/duplicate', duplicateProject);
router.post('/:id/export', exportProject);
router.post('/:id/versions', saveVersion);
router.post('/:id/versions/:versionId/restore', restoreVersion);
router.delete('/:id', deleteProject);

module.exports = router;
