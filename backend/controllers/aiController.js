const AiConversation = require('../models/AiConversation');
const Project = require('../models/Project');
const { saveImageBuffer } = require('../services/storageService');
const aiService = require('../services/aiService');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { logActivity } = require('../utils/activityLogger');

async function getOrCreateConversation(userId, conversationId, projectId) {
  if (conversationId) {
    const conv = await AiConversation.findById(conversationId);
    if (!conv) {
      const err = new Error('AI conversation not found.');
      err.statusCode = 404;
      throw err;
    }
    if (conv.userId.toString() !== userId.toString()) {
      const err = new Error('You do not have permission to access this conversation.');
      err.statusCode = 403;
      throw err;
    }
    return conv;
  }

  return AiConversation.create({
    userId,
    projectId: projectId || undefined,
    title: 'SmartWall AI Consultation',
  });
}

async function resolveAuthorizedProject(projectId, userId) {
  if (!projectId) return null;
  const project = await Project.findById(projectId);
  if (!project) {
    const err = new Error('Referenced project not found.');
    err.statusCode = 404;
    throw err;
  }
  if (project.userId.toString() !== userId.toString()) {
    const err = new Error('You do not have permission to use this project image.');
    err.statusCode = 403;
    throw err;
  }
  return project;
}

async function chat(req, res, next) {
  try {
    const { message, conversationId, projectId } = req.body;
    const conv = await getOrCreateConversation(req.user._id, conversationId, projectId);

    if (projectId && !conv.activeImageUrl) {
      const proj = await resolveAuthorizedProject(projectId, req.user._id);
      conv.projectId = proj._id;
      conv.activeImageUrl = proj.originalImageUrl;
    }

    conv.messages.push({ role: 'user', content: message });
    if (conv.messages.length === 1) {
      conv.title = message.slice(0, 56);
    }

    const aiResult = await aiService.chatWithContext({
      userMessage: message,
      history: conv.messages,
      analysis: conv.analysis,
      recommendations: conv.recommendations,
      hasActiveImage: Boolean(conv.activeImageUrl),
    });

    if (aiResult.recommendations && aiResult.recommendations.length > 0) {
      conv.recommendations = aiResult.recommendations;
    }

    let generatedDesign = undefined;
    if (aiResult.shouldGenerateImage && conv.activeImageUrl) {
      const targetIdx = Math.max(
        0,
        Math.min((conv.recommendations?.length || 1) - 1, aiResult.targetDesignIndex || 0)
      );
      const chosen = conv.recommendations?.[targetIdx] || {
        designName: 'SmartWall AI Makeover',
        primaryColor: 'Celadon Mist',
        primaryHex: '#88B09A',
        finish: 'Matte',
      };

      try {
        const gen = await runImageGeneration({
          userId: req.user._id,
          conv,
          design: chosen,
          customPrompt: message,
        });
        generatedDesign = gen.designVersion;
      } catch (genErr) {
        aiResult.reply += `\n\n(${genErr.message})`;
      }
    }

    conv.messages.push({
      role: 'assistant',
      content: aiResult.reply,
      recommendations: aiResult.recommendations || [],
      generatedDesign,
    });

    await conv.save();

    return sendSuccess(res, 200, 'AI response generated.', {
      conversationId: conv._id,
      reply: aiResult.reply,
      recommendations: aiResult.recommendations || [],
      generatedDesign: generatedDesign || null,
      conversation: conv,
    });
  } catch (err) {
    next(err);
  }
}

async function analyzeRoom(req, res, next) {
  try {
    const { conversationId, projectId, prompt } = req.body;
    const conv = await getOrCreateConversation(req.user._id, conversationId, projectId);

    let imageBuffer;
    let mimeType;
    let imageUrl = '';
    let linkedProject = null;

    if (req.file) {
      const saved = await saveImageBuffer(req.file.buffer, req.file.mimetype, 'smart-wall/rooms');
      imageUrl = saved.url;
      imageBuffer = req.file.buffer;
      mimeType = req.file.mimetype;

      linkedProject = await Project.create({
        userId: req.user._id,
        projectName: `AI Room — ${req.file.originalname.replace(/\.[^/.]+$/, '')}`,
        originalImageUrl: imageUrl,
      });
      conv.projectId = linkedProject._id;
    } else if (projectId) {
      linkedProject = await resolveAuthorizedProject(projectId, req.user._id);
      imageUrl = linkedProject.originalImageUrl;
      conv.projectId = linkedProject._id;
      const loaded = await aiService.loadImageBufferFromUrl(imageUrl);
      imageBuffer = loaded.buffer;
      mimeType = loaded.mimeType;
    } else if (conv.activeImageUrl) {
      imageUrl = conv.activeImageUrl;
      const loaded = await aiService.loadImageBufferFromUrl(imageUrl);
      imageBuffer = loaded.buffer;
      mimeType = loaded.mimeType;
    } else {
      return sendError(res, 400, 'Please upload a room image or select an existing project image.');
    }

    conv.activeImageUrl = imageUrl;
    conv.messages.push({
      role: 'user',
      content: prompt || 'Analyze my room and recommend suitable paint colours.',
      imageUrl,
    });

    const result = await aiService.analyzeRoomImage({
      imageBuffer,
      mimeType,
      userPrompt: prompt || '',
    });

    conv.analysis = result.analysis;
    conv.recommendations = result.recommendations;

    const assistantSummary =
      result.analysis.summary ||
      `I analyzed your ${result.analysis.roomType || 'room'} and prepared ${result.recommendations.length} personalized colour concepts.`;

    conv.messages.push({
      role: 'assistant',
      content: assistantSummary,
      recommendations: result.recommendations,
    });

    await conv.save();

    await logActivity({
      userId: req.user._id,
      activityType: 'AI_ROOM_ANALYZED',
      description: `Analyzed room image with SmartWall AI.`,
      projectId: conv.projectId,
    });

    return sendSuccess(res, 200, 'Room analyzed successfully.', {
      conversationId: conv._id,
      projectId: conv.projectId,
      imageUrl,
      analysis: result.analysis,
      recommendations: result.recommendations,
      reply: assistantSummary,
    });
  } catch (err) {
    next(err);
  }
}

async function getRecommendations(req, res, next) {
  try {
    const { conversationId, prompt } = req.body;
    const conv = await getOrCreateConversation(req.user._id, conversationId);

    const aiResult = await aiService.chatWithContext({
      userMessage: prompt || 'Suggest 3 to 5 personalized paint colour combinations.',
      history: conv.messages,
      analysis: conv.analysis,
      recommendations: conv.recommendations,
      hasActiveImage: Boolean(conv.activeImageUrl),
    });

    if (aiResult.recommendations.length > 0) {
      conv.recommendations = aiResult.recommendations;
    }

    conv.messages.push({ role: 'user', content: prompt || 'Recommend paint colours.' });
    conv.messages.push({
      role: 'assistant',
      content: aiResult.reply,
      recommendations: aiResult.recommendations,
    });

    await conv.save();

    return sendSuccess(res, 200, 'Recommendations generated.', {
      conversationId: conv._id,
      reply: aiResult.reply,
      recommendations: aiResult.recommendations,
    });
  } catch (err) {
    next(err);
  }
}

async function runImageGeneration({ userId, conv, design, customPrompt = '' }) {
  const loaded = await aiService.loadImageBufferFromUrl(conv.activeImageUrl);
  const generated = await aiService.generateRoomMakeover({
    imageBuffer: loaded.buffer,
    mimeType: loaded.mimeType,
    design,
    customPrompt,
  });

  if (generated.mode === 'ai_canvas_preview') {
    let project = null;
    if (conv.projectId) {
      project = await Project.findOne({ _id: conv.projectId, userId });
    }
    if (!project) {
      project = await Project.create({
        userId,
        projectName: design.designName || 'AI Room Makeover',
        originalImageUrl: conv.activeImageUrl,
      });
      conv.projectId = project._id;
    }

    const rawRegions = Array.isArray(conv.analysis?.wallRegions)
      ? conv.analysis.wallRegions.filter((r) => Array.isArray(r.points) && r.points.length >= 3)
      : [];

    const hasPrimary = rawRegions.some((r) => (r.role || 'primary') === 'primary');
    const hasSecondary = rawRegions.some((r) => r.role === 'secondary');
    const hasAccent = rawRegions.some((r) => r.role === 'accent');

    const wallRegions = [...rawRegions];
    if (!hasPrimary) {
      wallRegions.push({
        name: 'Main Wall (Primary)',
        role: 'primary',
        points: [
          { x: 0.26, y: 0.04 },
          { x: 0.76, y: 0.04 },
          { x: 0.76, y: 0.62 },
          { x: 0.26, y: 0.62 },
        ],
      });
    }
    if (!hasSecondary) {
      wallRegions.push({
        name: 'Side / Upper Wall (Secondary)',
        role: 'secondary',
        points: [
          { x: 0.76, y: 0.04 },
          { x: 0.97, y: 0.02 },
          { x: 0.97, y: 0.64 },
          { x: 0.76, y: 0.62 },
        ],
      });
    }
    if (!hasAccent) {
      wallRegions.push({
        name: 'Feature / Accent Wall',
        role: 'accent',
        points: [
          { x: 0.03, y: 0.02 },
          { x: 0.26, y: 0.04 },
          { x: 0.26, y: 0.62 },
          { x: 0.03, y: 0.64 },
        ],
      });
    }

    const excludeRegions = Array.isArray(conv.analysis?.excludeRegions)
      ? conv.analysis.excludeRegions
      : [];

    return {
      mode: 'ai_canvas_preview',
      project,
      wallRegions,
      excludeRegions,
      design,
      designVersion: null,
    };
  }

  const saved = await saveImageBuffer(
    generated.buffer,
    generated.mimeType,
    'smart-wall/ai-designs'
  );

  let project = null;
  if (conv.projectId) {
    project = await Project.findOne({ _id: conv.projectId, userId });
  }
  if (!project) {
    project = await Project.create({
      userId,
      projectName: design.designName || 'AI Room Makeover',
      originalImageUrl: conv.activeImageUrl,
    });
    conv.projectId = project._id;
  }

  const nextVersion = (project.aiDesigns?.length || 0) + 1;
  const designVersion = {
    designVersion: nextVersion,
    generatedImageUrl: saved.url,
    originalImageUrl: project.originalImageUrl,
    designName: design.designName || `AI Concept v${nextVersion}`,
    description: generated.description || design.explanation || '',
    suggestedColors: [
      { name: design.primaryColor, hexCode: design.primaryHex, role: 'Primary' },
      ...(design.secondaryColor
        ? [{ name: design.secondaryColor, hexCode: design.secondaryHex, role: 'Secondary' }]
        : []),
      ...(design.accentColor
        ? [{ name: design.accentColor, hexCode: design.accentHex, role: 'Accent' }]
        : []),
    ],
    projectId: project._id,
    conversationId: conv._id,
    createdAt: new Date(),
  };

  project.aiDesigns.push(designVersion);
  await project.save();

  conv.generatedDesigns.push(designVersion);

  await logActivity({
    userId,
    activityType: 'AI_DESIGN_GENERATED',
    description: `Generated AI makeover "${designVersion.designName}" (v${nextVersion}).`,
    projectId: project._id,
  });

  return { designVersion, project };
}

async function generateDesign(req, res, next) {
  try {
    const { conversationId, projectId, designIndex, design, customPrompt } = req.body;
    const conv = await getOrCreateConversation(req.user._id, conversationId, projectId);

    if (projectId && !conv.activeImageUrl) {
      const proj = await resolveAuthorizedProject(projectId, req.user._id);
      conv.projectId = proj._id;
      conv.activeImageUrl = proj.originalImageUrl;
    }

    if (!conv.activeImageUrl) {
      return sendError(res, 400, 'Please upload or select a room image before generating a makeover.');
    }

    const chosenDesign =
      design ||
      (typeof designIndex === 'number' && conv.recommendations?.[designIndex]) ||
      conv.recommendations?.[0];

    if (!chosenDesign || !chosenDesign.primaryHex) {
      return sendError(res, 400, 'Please select a colour design recommendation first.');
    }

    const result = await runImageGeneration({
      userId: req.user._id,
      conv,
      design: chosenDesign,
      customPrompt,
    });

    if (result.mode === 'ai_canvas_preview') {
      const assistantMsg = `Generated wall-painted preview for **${chosenDesign.designName}** (${chosenDesign.primaryColor} ${chosenDesign.primaryHex}).`;
      await conv.save();
      return sendSuccess(res, 200, 'AI wall preview ready.', {
        mode: 'ai_canvas_preview',
        conversationId: conv._id,
        projectId: result.project._id,
        originalImageUrl: result.project.originalImageUrl,
        wallRegions: result.wallRegions,
        excludeRegions: result.excludeRegions || [],
        design: chosenDesign,
        reply: assistantMsg,
      });
    }

    const { designVersion, project } = result;

    const assistantMsg = `Here is your AI makeover concept for **${designVersion.designName}** (${chosenDesign.primaryColor} ${chosenDesign.primaryHex}). Note: AI-generated images are visual concepts and not pixel-perfect wall masks.`;

    conv.messages.push({
      role: 'assistant',
      content: assistantMsg,
      generatedDesign: designVersion,
    });
    await conv.save();

    return sendSuccess(res, 200, 'AI makeover generated.', {
      conversationId: conv._id,
      projectId: project._id,
      generatedDesign: designVersion,
      reply: assistantMsg,
    });
  } catch (err) {
    next(err);
  }
}

async function listConversations(req, res, next) {
  try {
    const conversations = await AiConversation.find({ userId: req.user._id })
      .sort({ updatedAt: -1 })
      .limit(20)
      .select('title activeImageUrl projectId updatedAt createdAt');

    return sendSuccess(res, 200, 'Conversations retrieved.', { conversations });
  } catch (err) {
    next(err);
  }
}

async function getConversation(req, res, next) {
  try {
    const conv = await AiConversation.findById(req.params.id);
    if (!conv) {
      return sendError(res, 404, 'Conversation not found.');
    }
    if (conv.userId.toString() !== req.user._id.toString()) {
      return sendError(res, 403, 'Access denied.');
    }
    return sendSuccess(res, 200, 'Conversation retrieved.', { conversation: conv });
  } catch (err) {
    next(err);
  }
}

async function deleteConversation(req, res, next) {
  try {
    const conv = await AiConversation.findById(req.params.id);
    if (!conv) {
      return sendError(res, 404, 'Conversation not found.');
    }
    if (conv.userId.toString() !== req.user._id.toString()) {
      return sendError(res, 403, 'Access denied.');
    }
    await conv.deleteOne();
    return sendSuccess(res, 200, 'Conversation deleted.');
  } catch (err) {
    next(err);
  }
}

async function getStatus(_req, res) {
  const provider = aiService.resolveProvider();
  return sendSuccess(res, 200, 'AI status retrieved.', {
    configured: Boolean(provider),
    provider: provider || 'none',
    supportsVision: Boolean(provider && provider !== 'groq'),
    supportsImageGeneration: Boolean(provider && provider !== 'groq' && provider !== 'openrouter'),
  });
}

async function consultant(req, res, next) {
  try {
    const {
      roomType = 'Living Room',
      lighting = 'Natural Daylight',
      furniture = 'Warm Wood',
      flooring = 'Oak Timber',
      atmosphere = 'Calm & Warm',
      colorPreference = 'Neutral Earth Tones',
      style = 'Contemporary',
      budget = 'Moderate',
    } = req.body;

    const prompt = `Act as an architectural colour consultant. Provide a structured recommendation for:
- Room Type: ${roomType}
- Lighting: ${lighting}
- Furniture: ${furniture}
- Flooring: ${flooring}
- Atmosphere: ${atmosphere}
- Colour Preference: ${colorPreference}
- Style: ${style}
- Budget Tier: ${budget}
Explain why the combination works, which wall should be the accent wall, how lighting affects undertones, and return 3 structured design concepts.`;

    const result = await aiService.chatWithContext({
      userMessage: prompt,
      history: [],
      hasActiveImage: false,
    });

    return sendSuccess(res, 200, 'Consultation complete.', {
      reply: result.reply,
      recommendations: result.recommendations || [],
    });
  } catch (err) {
    next(err);
  }
}

async function generateMoodboard(req, res, next) {
  try {
    const { style = 'Contemporary', roomType = 'Living Room', prompt = '' } = req.body;
    const message = `Generate an architectural interior moodboard for a ${style} ${roomType}. ${prompt}
Return recommendations with harmonious primary, secondary, and accent colours, recommended finishes, textures, flooring inspiration, furniture references, and lighting direction.`;

    const result = await aiService.chatWithContext({
      userMessage: message,
      history: [],
      hasActiveImage: false,
    });

    const lead = result.recommendations?.[0];
    const moodboard = {
      title: `${style} ${roomType} Moodboard`,
      style,
      wallColors: lead
        ? [
            { name: lead.primaryColor, hexCode: lead.primaryHex, role: 'Primary Wall' },
            { name: lead.secondaryColor || 'Warm Ivory', hexCode: lead.secondaryHex || '#F5F1E9', role: 'Secondary / Trim' },
          ]
        : [],
      accentColors: lead && lead.accentHex
        ? [{ name: lead.accentColor || 'Terracotta', hexCode: lead.accentHex }]
        : [],
      textures: [lead?.finish || 'Matte', 'Lime Plaster', 'Natural Linen'],
      flooring: style.toLowerCase().includes('indian') ? 'Hand-honed Kota or Teakwood' : 'Engineered Warm Oak',
      furniture: `${style} silhouettes in natural timber, stone, and woven upholstery`,
      lighting: 'Warm 2700K–3000K layered accent lamps paired with diffused daylight',
      rationale: lead?.explanation || result.reply,
    };

    return sendSuccess(res, 200, 'Moodboard generated.', {
      moodboard,
      reply: result.reply,
      recommendations: result.recommendations || [],
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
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
};
