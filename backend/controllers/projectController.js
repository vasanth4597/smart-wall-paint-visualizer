const Project = require('../models/Project');
const { saveImageBuffer, saveBase64Png } = require('../services/storageService');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { logActivity } = require('../utils/activityLogger');

async function uploadRoomImage(req, res, next) {
  try {
    if (!req.file) {
      return sendError(res, 400, 'Please select a JPG, JPEG, or PNG room image to upload.');
    }

    const result = await saveImageBuffer(
      req.file.buffer,
      req.file.mimetype,
      'smart-wall/rooms'
    );

    await logActivity({
      userId: req.user._id,
      activityType: 'IMAGE_UPLOADED',
      description: `Uploaded a room photograph (${req.file.originalname}).`,
    });

    return sendSuccess(res, 201, 'Room image uploaded successfully.', {
      imageUrl: result.url,
      storage: result.storage,
      originalName: req.file.originalname,
      size: req.file.size,
      mimeType: req.file.mimetype,
    });
  } catch (err) {
    next(err);
  }
}

async function createProject(req, res, next) {
  try {
    const {
      projectName,
      roomType,
      notes,
      originalImageUrl,
      originalWidth,
      originalHeight,
      wallMasks,
      selectedColors,
      appliedPatterns,
      editorSettings,
      estimate,
      moodboards,
    } = req.body;

    const project = await Project.create({
      userId: req.user._id,
      projectName: projectName || 'Untitled Room',
      roomType: roomType || 'Living Room',
      notes: notes || '',
      originalImageUrl,
      originalWidth: originalWidth || 0,
      originalHeight: originalHeight || 0,
      wallMasks: wallMasks || [],
      selectedColors: selectedColors || [],
      appliedPatterns: appliedPatterns || [],
      editorSettings: editorSettings || {},
      estimate: estimate || undefined,
      moodboards: moodboards || [],
    });

    await logActivity({
      userId: req.user._id,
      activityType: 'PROJECT_CREATED',
      description: `Created project "${project.projectName}".`,
      projectId: project._id,
    });

    return sendSuccess(res, 201, 'Project created successfully.', { project });
  } catch (err) {
    next(err);
  }
}

async function getProjects(req, res, next) {
  try {
    const {
      search = '',
      sort = 'newest',
      page = '1',
      limit = '12',
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));

    const query = { userId: req.user._id };
    if (search.trim()) {
      query.projectName = { $regex: search.trim(), $options: 'i' };
    }

    const sortMap = {
      newest: { updatedAt: -1 },
      oldest: { updatedAt: 1 },
      name_asc: { projectName: 1 },
      name_desc: { projectName: -1 },
    };
    const sortBy = sortMap[sort] || sortMap.newest;

    const [projects, total] = await Promise.all([
      Project.find(query)
        .sort(sortBy)
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Project.countDocuments(query),
    ]);

    return sendSuccess(
      res,
      200,
      'Projects retrieved.',
      { projects },
      {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      }
    );
  } catch (err) {
    next(err);
  }
}

async function getProjectById(req, res, next) {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return sendError(res, 404, 'Project not found.');
    }

    if (
      project.userId.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return sendError(res, 403, 'You do not have permission to access this project.');
    }

    return sendSuccess(res, 200, 'Project retrieved.', { project });
  } catch (err) {
    next(err);
  }
}

async function updateProject(req, res, next) {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return sendError(res, 404, 'Project not found.');
    }

    if (project.userId.toString() !== req.user._id.toString()) {
      return sendError(res, 403, 'You do not have permission to modify this project.');
    }

    const allowedFields = [
      'projectName',
      'roomType',
      'notes',
      'wallMasks',
      'selectedColors',
      'appliedPatterns',
      'editorSettings',
      'finalImageUrl',
      'originalWidth',
      'originalHeight',
      'estimate',
      'moodboards',
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        project[field] = req.body[field];
      }
    }

    await project.save();

    await logActivity({
      userId: req.user._id,
      activityType: 'PROJECT_UPDATED',
      description: `Updated project "${project.projectName}".`,
      projectId: project._id,
    });

    return sendSuccess(res, 200, 'Project saved successfully.', { project });
  } catch (err) {
    next(err);
  }
}

async function duplicateProject(req, res, next) {
  try {
    const source = await Project.findById(req.params.id);
    if (!source) {
      return sendError(res, 404, 'Project not found.');
    }

    if (source.userId.toString() !== req.user._id.toString()) {
      return sendError(res, 403, 'You do not have permission to duplicate this project.');
    }

    const copy = await Project.create({
      userId: req.user._id,
      projectName: `${source.projectName} (Copy)`,
      roomType: source.roomType || 'Living Room',
      notes: source.notes || '',
      originalImageUrl: source.originalImageUrl,
      originalWidth: source.originalWidth,
      originalHeight: source.originalHeight,
      finalImageUrl: source.finalImageUrl,
      wallMasks: source.wallMasks,
      selectedColors: source.selectedColors,
      appliedPatterns: source.appliedPatterns,
      editorSettings: source.editorSettings,
      estimate: source.estimate,
      moodboards: source.moodboards,
    });

    await logActivity({
      userId: req.user._id,
      activityType: 'PROJECT_DUPLICATED',
      description: `Duplicated "${source.projectName}" as "${copy.projectName}".`,
      projectId: copy._id,
    });

    return sendSuccess(res, 201, 'Project duplicated successfully.', { project: copy });
  } catch (err) {
    next(err);
  }
}

async function exportProject(req, res, next) {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return sendError(res, 404, 'Project not found.');
    }

    if (project.userId.toString() !== req.user._id.toString()) {
      return sendError(res, 403, 'You do not have permission to export this project.');
    }

    const { imageDataUrl } = req.body;
    if (!imageDataUrl) {
      return sendError(res, 400, 'Exported image data is required.');
    }

    const saved = await saveBase64Png(imageDataUrl, 'smart-wall/exports');
    project.finalImageUrl = saved.url;
    await project.save();

    await logActivity({
      userId: req.user._id,
      activityType: 'PROJECT_EXPORTED',
      description: `Exported painted design for "${project.projectName}".`,
      projectId: project._id,
    });

    return sendSuccess(res, 200, 'Design exported successfully.', {
      finalImageUrl: saved.url,
      project,
    });
  } catch (err) {
    next(err);
  }
}

async function deleteProject(req, res, next) {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return sendError(res, 404, 'Project not found.');
    }

    if (
      project.userId.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      return sendError(res, 403, 'You do not have permission to delete this project.');
    }

    await project.deleteOne();

    await logActivity({
      userId: req.user._id,
      activityType: 'PROJECT_DELETED',
      description: `Deleted project "${project.projectName}".`,
    });

    return sendSuccess(res, 200, 'Project deleted successfully.');
  } catch (err) {
    next(err);
  }
}

async function saveVersion(req, res, next) {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return sendError(res, 404, 'Project not found.');
    if (project.userId.toString() !== req.user._id.toString()) {
      return sendError(res, 403, 'You do not have permission to modify this project.');
    }

    const nextNum = (project.versions?.length || 0) + 1;
    project.versions.push({
      versionNumber: nextNum,
      label: req.body.label || `Version ${nextNum}`,
      finalImageUrl: req.body.finalImageUrl || project.finalImageUrl || '',
      wallMasks: req.body.wallMasks || project.wallMasks || [],
      selectedColors: req.body.selectedColors || project.selectedColors || [],
      appliedPatterns: req.body.appliedPatterns || project.appliedPatterns || [],
      editorSettings: req.body.editorSettings || project.editorSettings || {},
    });
    if (project.versions.length > 20) {
      project.versions = project.versions.slice(-20);
    }
    await project.save();

    await logActivity({
      userId: req.user._id,
      activityType: 'PROJECT_VERSION_SAVED',
      description: `Saved snapshot v${nextNum} for "${project.projectName}".`,
      projectId: project._id,
    });

    return sendSuccess(res, 201, `Version ${nextNum} saved.`, { project });
  } catch (err) {
    next(err);
  }
}

async function restoreVersion(req, res, next) {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return sendError(res, 404, 'Project not found.');
    if (project.userId.toString() !== req.user._id.toString()) {
      return sendError(res, 403, 'You do not have permission to modify this project.');
    }

    const ver = project.versions.id(req.params.versionId);
    if (!ver) return sendError(res, 404, 'Version snapshot not found.');

    project.wallMasks = ver.wallMasks;
    project.selectedColors = ver.selectedColors;
    project.appliedPatterns = ver.appliedPatterns;
    project.editorSettings = ver.editorSettings;
    if (ver.finalImageUrl) project.finalImageUrl = ver.finalImageUrl;
    await project.save();

    return sendSuccess(res, 200, `Restored "${ver.label}".`, { project });
  } catch (err) {
    next(err);
  }
}

module.exports = {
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
};
