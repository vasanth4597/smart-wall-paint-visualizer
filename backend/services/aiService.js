const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const Color = require('../models/Color');
const { UPLOADS_DIR } = require('./storageService');

let testAdapter = null;

function setTestAdapter(adapter) {
  testAdapter = adapter;
}

function resolveProvider() {
  if (testAdapter) return 'test';
  const pref = (env.ai.provider || 'auto').toLowerCase();
  const hasGemini = Boolean(env.ai.geminiApiKey);
  const hasOpenRouter = Boolean(env.ai.openrouterApiKey);
  const hasGroq = Boolean(env.ai.groqApiKey);
  const hasApinex = Boolean(env.ai.apinexApiKey);
  const hasOpenai = Boolean(env.ai.openaiApiKey);

  if (pref === 'gemini' && hasGemini) return 'gemini';
  if (pref === 'openrouter' && hasOpenRouter) return 'openrouter';
  if (pref === 'groq' && hasGroq) return 'groq';
  if (pref === 'apinex' && hasApinex) return 'apinex';
  if (pref === 'openai' && hasOpenai) return 'openai';
  if (pref === 'auto') {
    if (hasGemini) return 'gemini';
    if (hasOpenRouter) return 'openrouter';
    if (hasGroq) return 'groq';
    if (hasApinex) return 'apinex';
    if (hasOpenai) return 'openai';
  }
  return null;
}

function createAiUnavailableError(message, code = 'AI_NOT_CONFIGURED') {
  const err = new Error(message);
  err.statusCode = 503;
  err.code = code;
  return err;
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.ai.timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('AI service timed out. Please try again.');
      timeoutErr.statusCode = 504;
      throw timeoutErr;
    }
    throw createAiUnavailableError(
      'Unable to reach the AI service due to a network error. Please check your connection and try again.',
      'AI_NETWORK_ERROR'
    );
  } finally {
    clearTimeout(timer);
  }
}

function hexToRgb(hex) {
  const clean = (hex || '#888888').replace('#', '');
  if (clean.length !== 6) return { r: 128, g: 128, b: 128 };
  return {
    r: parseInt(clean.substring(0, 2), 16),
    g: parseInt(clean.substring(2, 4), 16),
    b: parseInt(clean.substring(4, 6), 16),
  };
}

function colorDistance(hexA, hexB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
}

async function matchRecommendationsWithCatalogue(recommendations = []) {
  const catalogue = await Color.find({ isActive: true }).lean();
  return recommendations.map((rec) => {
    const normalizedHex = /^#[0-9A-Fa-f]{6}$/.test(rec.primaryHex || '')
      ? rec.primaryHex.toUpperCase()
      : '#88B09A';

    let bestMatch = null;
    let minDist = Infinity;
    for (const c of catalogue) {
      const dist = colorDistance(normalizedHex, c.hexCode);
      if (dist < minDist) {
        minDist = dist;
        bestMatch = c;
      }
    }

    const matched = Boolean(bestMatch && minDist <= 52);
    return {
      designName: rec.designName || 'Curated Design',
      primaryColor: rec.primaryColor || 'Custom Shade',
      primaryHex: normalizedHex,
      secondaryColor: rec.secondaryColor || 'Warm Ivory',
      secondaryHex: /^#[0-9A-Fa-f]{6}$/.test(rec.secondaryHex || '') ? rec.secondaryHex.toUpperCase() : '#F5F0E6',
      accentColor: rec.accentColor || 'Champagne Gold',
      accentHex: /^#[0-9A-Fa-f]{6}$/.test(rec.accentHex || '') ? rec.accentHex.toUpperCase() : '#C59B48',
      finish: rec.finish || 'Matte',
      style: rec.style || 'Contemporary',
      explanation: rec.explanation || '',
      catalogueMatch: matched
        ? {
            matched: true,
            colorId: bestMatch._id,
            name: bestMatch.name,
            hexCode: bestMatch.hexCode,
          }
        : { matched: false },
    };
  });
}

function extractMessageText(message) {
  const c = message?.content;
  if (typeof c === 'string' && c.trim()) return c.trim();
  if (Array.isArray(c)) {
    const joined = c
      .map((part) => (typeof part === 'string' ? part : part?.text || ''))
      .join('\n')
      .trim();
    if (joined) return joined;
  }
  const r = message?.reasoning || message?.reasoning_content || '';
  if (typeof r === 'string' && r.includes('{') && r.includes('}')) {
    return r.trim();
  }
  return '';
}

function extractJson(text, fallbackToReply = false) {
  const stripped = (text || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenceMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(stripped);
  const candidate = fenceMatch ? fenceMatch[1].trim() : stripped;
  try {
    return JSON.parse(candidate);
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
      } catch {
      }
    }
    if (fallbackToReply && stripped) {
      return {
        reply: stripped.replace(/^```(?:json)?|```$/gi, '').trim(),
        recommendations: [],
        shouldGenerateImage: false,
        targetDesignIndex: 0,
      };
    }
    throw new Error('AI model returned an unexpected non-JSON format.');
  }
}

async function loadImageBufferFromUrl(imageUrl) {
  if (!imageUrl) {
    const err = new Error('Room image URL is required.');
    err.statusCode = 400;
    throw err;
  }

  if (imageUrl.startsWith('/uploads/')) {
    const filename = path.basename(imageUrl);
    const fullPath = path.join(UPLOADS_DIR, filename);
    if (!fs.existsSync(fullPath)) {
      const err = new Error('Stored room image was not found on server.');
      err.statusCode = 404;
      throw err;
    }
    const buffer = await fs.promises.readFile(fullPath);
    const ext = path.extname(filename).toLowerCase();
    const mimeType = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
    return { buffer, mimeType };
  }

  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    const res = await fetchWithTimeout(imageUrl);
    if (!res.ok) {
      const err = new Error('Failed to retrieve remote room image.');
      err.statusCode = 400;
      throw err;
    }
    const arrayBuf = await res.arrayBuffer();
    const mimeType = res.headers.get('content-type') || 'image/jpeg';
    return { buffer: Buffer.from(arrayBuf), mimeType };
  }

  const err = new Error('Unsupported image source URL.');
  err.statusCode = 400;
  throw err;
}

async function callOpenAiCompatibleJson({ baseUrl, apiKey, model, messages, providerLabel, fallbackToReply = false, maxTokens = 2400 }) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const res = await fetchWithTimeout(`${cleanBase}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.45,
      max_tokens: maxTokens,
      messages,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    if (res.status === 402 || res.status === 429) {
      console.error(`[AI] ${providerLabel} rate/quota limit (${res.status}):`, errText.slice(0, 220));
      throw createAiUnavailableError(
        'SmartWall AI is experiencing high demand right now. Please wait a few seconds and try again.',
        'AI_QUOTA_EXCEEDED'
      );
    }
    if (res.status === 401 || res.status === 403) {
      console.error(`[AI] ${providerLabel} auth error (${res.status}). Check server environment variables.`);
      throw createAiUnavailableError(
        'SmartWall AI is temporarily unavailable. Please try again shortly.',
        'AI_AUTH_ERROR'
      );
    }
    console.error(`[AI] ${providerLabel} API error (${res.status}):`, errText.slice(0, 220));
    const apiErr = new Error('SmartWall AI is temporarily busy. Please try again in a moment.');
    apiErr.statusCode = res.status;
    throw apiErr;
  }

  const json = await res.json();
  const text = extractMessageText(json?.choices?.[0]?.message);
  if (!text) {
    console.error(`[AI] ${providerLabel} model "${model}" returned empty content.`);
    const emptyErr = new Error('SmartWall AI had trouble generating a response. Please try again.');
    emptyErr.statusCode = 502;
    emptyErr.code = 'AI_EMPTY_RESPONSE';
    throw emptyErr;
  }
  return extractJson(text, fallbackToReply);
}

async function callApinexJson(messages, fallbackToReply = false) {
  return callOpenAiCompatibleJson({
    baseUrl: env.ai.apinexBaseUrl || 'https://api.apinex.bond/v1',
    apiKey: env.ai.apinexApiKey,
    model: env.ai.apinexModel || 'free/gpt-6-luna',
    messages,
    providerLabel: 'APInex',
    fallbackToReply,
  });
}

async function callOpenRouterWithFallback(messages, fallbackToReply = false, requiresVision = false) {
  const configured = env.ai.openrouterModel || 'nvidia/nemotron-3.5-super-vl:free';
  const pool = requiresVision
    ? [
        configured,
        'nvidia/nemotron-3.5-super-vl:free',
        'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
        'google/gemma-4-31b-it:free',
        'google/gemma-4-26b-a4b-it:free',
        'particle-ai/particle-1:free',
      ]
    : [
        'nvidia/nemotron-3-ultra-550b-a55b:free',
        configured,
        'nvidia/nemotron-3.5-super-vl:free',
        'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
        'google/gemma-4-31b-it:free',
        'google/gemma-4-26b-a4b-it:free',
      ];
  const candidates = [...new Set(pool.filter(Boolean))];
  let lastErr = null;

  for (const model of candidates) {
    try {
      return await callOpenAiCompatibleJson({
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: env.ai.openrouterApiKey,
        model,
        messages,
        providerLabel: 'OpenRouter',
        fallbackToReply,
        maxTokens: 2800,
      });
    } catch (err) {
      if (err.code === 'AI_AUTH_ERROR') {
        throw err;
      }
      lastErr = err;
    }
  }

  if (requiresVision) {
    throw createAiUnavailableError(
      'Photo analysis is temporarily busy right now. Please try again shortly, describe your room in chat for instant colour recommendations, or paint your walls directly in the Room Visualizer.',
      'VISION_TEMPORARILY_UNAVAILABLE'
    );
  }
  throw lastErr || createAiUnavailableError('SmartWall AI is experiencing high demand right now. Please retry in a moment.', 'AI_QUOTA_EXCEEDED');
}

async function callGeminiJson(parts, fallbackToReply = false) {
  const models = [...new Set([env.ai.geminiTextModel || 'gemini-2.5-flash', 'gemini-2.5-flash', 'gemini-2.0-flash'])];
  let lastErr = null;
  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.ai.geminiApiKey}`;
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.45,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      if (res.status === 401 || res.status === 403) {
        console.error(`[AI] Gemini auth error (${res.status}). Check GEMINI_API_KEY.`);
        throw createAiUnavailableError(
          'SmartWall AI is temporarily unavailable. Please try again shortly.',
          'AI_AUTH_ERROR'
        );
      }
      if (res.status === 429) {
        console.error(`[AI] Gemini rate/quota limit (${res.status}) on ${model}.`);
        lastErr = createAiUnavailableError(
          'SmartWall AI is experiencing high demand right now. Please wait a few seconds and try again.',
          'AI_QUOTA_EXCEEDED'
        );
        continue;
      }
      if (res.status === 404 || res.status === 400 || res.status >= 500) {
        console.error(`[AI] Gemini API error (${res.status}) on ${model}:`, errText.slice(0, 180));
        lastErr = new Error('SmartWall AI is temporarily busy. Please try again in a moment.');
        continue;
      }
      console.error(`[AI] Gemini API error (${res.status}):`, errText.slice(0, 220));
      throw new Error('SmartWall AI is temporarily busy. Please try again in a moment.');
    }

    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    return extractJson(text, fallbackToReply);
  }
  throw lastErr || createAiUnavailableError('SmartWall AI photo analysis is temporarily unavailable. Please try again shortly.', 'AI_QUOTA_EXCEEDED');
}

async function callOpenAiJson(messages) {
  const res = await fetchWithTimeout('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.ai.openaiApiKey}`,
    },
    body: JSON.stringify({
      model: env.ai.openaiTextModel,
      temperature: 0.55,
      response_format: { type: 'json_object' },
      messages,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    if (res.status === 429 && errText.includes('insufficient_quota')) {
      console.error('[AI] OpenAI quota exceeded.');
      throw createAiUnavailableError(
        'SmartWall AI is experiencing high demand right now. Please try again shortly.',
        'AI_QUOTA_EXCEEDED'
      );
    }
    if (res.status === 401) {
      console.error('[AI] OpenAI auth error (401).');
      throw createAiUnavailableError(
        'SmartWall AI is temporarily unavailable. Please try again shortly.',
        'AI_AUTH_ERROR'
      );
    }
    console.error(`[AI] OpenAI API error (${res.status}):`, errText.slice(0, 220));
    throw new Error('SmartWall AI is temporarily busy. Please try again in a moment.');
  }

  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content || '{}';
  return extractJson(text);
}

async function analyzeRoomImage({ imageBuffer, mimeType, userPrompt = '' }) {
  const provider = resolveProvider();
  if (!provider) {
    throw createAiUnavailableError(
      'SmartWall AI is temporarily unavailable right now. You can paint your walls directly in the Room Visualizer.'
    );
  }

  const catalogue = await Color.find({ isActive: true }).limit(30).lean();
  const catalogueList = catalogue.map((c) => `${c.name} (${c.hexCode}, ${c.category})`).join(', ');

  const systemPrompt = `You are SmartWall AI, an expert interior design and colour consultant.
Analyze the provided room photograph carefully based ONLY on what is visibly present. Do NOT claim exact room measurements or automatic wall-boundary detection.
Return STRICT JSON with this exact schema:
{
  "analysis": {
    "roomType": "string",
    "existingWallColors": ["string"],
    "furnitureColors": ["string"],
    "flooringColors": ["string"],
    "lighting": "string",
    "interiorStyle": "string",
    "dominantColors": ["string"],
    "accentOpportunities": "string",
    "summary": "2-3 sentence helpful summary of the visible room",
    "wallRegions": [
      {
        "name": "Main Wall (Primary)",
        "role": "primary",
        "points": [
          { "x": 0.28, "y": 0.04 },
          { "x": 0.78, "y": 0.04 },
          { "x": 0.78, "y": 0.62 },
          { "x": 0.28, "y": 0.62 }
        ]
      },
      {
        "name": "Side / Trim Wall (Secondary)",
        "role": "secondary",
        "points": [
          { "x": 0.78, "y": 0.04 },
          { "x": 0.98, "y": 0.02 },
          { "x": 0.98, "y": 0.65 },
          { "x": 0.78, "y": 0.62 }
        ]
      },
      {
        "name": "Feature / Accent Wall",
        "role": "accent",
        "points": [
          { "x": 0.02, "y": 0.02 },
          { "x": 0.28, "y": 0.04 },
          { "x": 0.28, "y": 0.62 },
          { "x": 0.02, "y": 0.65 }
        ]
      }
    ],
    "excludeRegions": [
      {
        "name": "Window / Furniture / Artwork",
        "points": []
      }
    ]
  },
  "recommendations": [
    {
      "designName": "DESIGN 1: ...",
      "primaryColor": "Color Name",
      "primaryHex": "#RRGGBB",
      "secondaryColor": "Color Name",
      "secondaryHex": "#RRGGBB",
      "accentColor": "Color Name",
      "accentHex": "#RRGGBB",
      "finish": "Matte | Eggshell | Satin | Semi-Gloss",
      "style": "e.g. Modern Natural",
      "explanation": "Why this suits the visible furniture, flooring, and lighting, and which colour goes on which wall/area (primary, secondary, accent)"
    }
  ]
}
Provide 3 to 5 recommendations. For wallRegions (role: primary, secondary, or accent) and excludeRegions (windows, doors, framed art, sofas/beds), use normalized 0..1 image coordinates matching what is visibly in the photo. Where appropriate, draw inspiration from these Smart Wall catalogue shades: ${catalogueList}.
${userPrompt ? `User request focus: ${userPrompt}` : ''}`;

  let raw;
  if (provider === 'test') {
    raw = await testAdapter.analyzeRoomImage({ imageBuffer, mimeType, userPrompt, catalogue });
  } else if (provider === 'gemini') {
    raw = await callGeminiJson([
      { text: systemPrompt },
      { inlineData: { mimeType, data: imageBuffer.toString('base64') } },
    ]);
  } else {
    const dataUri = `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
    const visionMessages = [
      {
        role: 'user',
        content: [
          { type: 'text', text: systemPrompt },
          { type: 'image_url', image_url: { url: dataUri } },
        ],
      },
    ];
    if (provider === 'apinex') {
      raw = await callApinexJson(visionMessages, false);
    } else if (provider === 'openrouter') {
      try {
        raw = await callOpenRouterWithFallback(visionMessages, false, true);
      } catch (orErr) {
        if (env.ai.geminiApiKey) {
          raw = await callGeminiJson([
            { text: systemPrompt },
            { inlineData: { mimeType, data: imageBuffer.toString('base64') } },
          ]);
        } else {
          throw orErr;
        }
      }
    } else if (provider === 'groq') {
      try {
        raw = await callOpenAiCompatibleJson({
          baseUrl: 'https://api.groq.com/openai/v1',
          apiKey: env.ai.groqApiKey,
          model: env.ai.groqModel,
          messages: visionMessages,
          providerLabel: 'Groq',
          fallbackToReply: false,
        });
      } catch (groqErr) {
        if (env.ai.geminiApiKey) {
          raw = await callGeminiJson([
            { text: systemPrompt },
            { inlineData: { mimeType, data: imageBuffer.toString('base64') } },
          ]);
        } else {
          throw createAiUnavailableError(
            'Photo analysis is temporarily unavailable right now. Describe your room in chat for instant colour recommendations, or paint your walls directly in the Room Visualizer.',
            'VISION_NOT_SUPPORTED'
          );
        }
      }
    } else {
      raw = await callOpenAiJson(visionMessages);
    }
  }

  const matchedRecs = await matchRecommendationsWithCatalogue(raw.recommendations || []);
  return {
    analysis: raw.analysis || {},
    recommendations: matchedRecs,
  };
}

async function chatWithContext({
  userMessage,
  history = [],
  analysis = null,
  recommendations = [],
  hasActiveImage = false,
}) {
  const provider = resolveProvider();
  if (!provider) {
    throw createAiUnavailableError(
      'SmartWall AI is temporarily unavailable right now. Please try again in a moment, or explore colours directly in the Room Visualizer.'
    );
  }

  const catalogue = await Color.find({ isActive: true }).limit(25).lean();
  const catalogueList = catalogue.map((c) => `${c.name} (${c.hexCode})`).join(', ');

  const contextBlock = `You are SmartWall AI, an intelligent interior design assistant embedded inside SMART WALL.
Context:
- User has an active room image attached: ${hasActiveImage ? 'YES' : 'NO'}
- Previous Room Analysis: ${analysis && analysis.summary ? JSON.stringify(analysis) : 'None yet'}
- Current Recommendations: ${recommendations.length ? JSON.stringify(recommendations.map((r, i) => ({ index: i, designName: r.designName, primaryColor: r.primaryColor, primaryHex: r.primaryHex }))) : 'None yet'}
- Sample Catalogue Colours: ${catalogueList}

Respond in STRICT JSON:
{
  "reply": "Conversational, helpful interior design response.",
  "recommendations": [],
  "shouldGenerateImage": false,
  "targetDesignIndex": 0
}
Rules:
- If the user asks for colour combinations, makeovers, brighter rooms, or furniture-matching colours, populate "recommendations" with 3 structured designs (same schema: designName, primaryColor, primaryHex, secondaryColor, secondaryHex, accentColor, accentHex, finish, style, explanation).
- If the user explicitly asks to visualize, generate, or show a design in their room (e.g. "show me this in my room", "generate the first option", "make it lighter and show me"), set "shouldGenerateImage": true and set "targetDesignIndex" (0-based) to the referenced option (or 0 if general).
- Keep replies concise, warm, and accurate.`;

  const recentHistory = history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'SmartWall AI'}: ${m.content}`)
    .join('\n');

  const fullPrompt = `${contextBlock}\n\nConversation so far:\n${recentHistory}\n\nUser: ${userMessage}`;

  let raw;
  if (provider === 'test') {
    raw = await testAdapter.chat({ userMessage, history, analysis, recommendations, hasActiveImage, catalogue });
  } else if (provider === 'apinex') {
    raw = await callApinexJson([{ role: 'user', content: fullPrompt }], true);
  } else if (provider === 'openrouter') {
    raw = await callOpenRouterWithFallback([{ role: 'user', content: fullPrompt }], true, false);
  } else if (provider === 'groq') {
    raw = await callOpenAiCompatibleJson({
      baseUrl: 'https://api.groq.com/openai/v1',
      apiKey: env.ai.groqApiKey,
      model: env.ai.groqModel,
      messages: [{ role: 'user', content: fullPrompt }],
      providerLabel: 'Groq',
      fallbackToReply: true,
    });
  } else if (provider === 'gemini') {
    raw = await callGeminiJson([{ text: fullPrompt }], true);
  } else {
    raw = await callOpenAiJson([{ role: 'user', content: fullPrompt }]);
  }

  const matchedRecs = raw.recommendations?.length
    ? await matchRecommendationsWithCatalogue(raw.recommendations)
    : [];

  return {
    reply: raw.reply || 'Here are my design thoughts for your space.',
    recommendations: matchedRecs,
    shouldGenerateImage: Boolean(raw.shouldGenerateImage),
    targetDesignIndex: typeof raw.targetDesignIndex === 'number' ? raw.targetDesignIndex : 0,
  };
}

async function generateRoomMakeover({ imageBuffer, mimeType, design, customPrompt = '' }) {
  const provider = resolveProvider();
  if (!provider) {
    throw createAiUnavailableError(
      'AI preview generation is temporarily unavailable. You can preview this exact colour immediately in the Room Visualizer.',
      'IMAGE_GEN_UNAVAILABLE'
    );
  }

  const prompt = `Edit this interior room photograph to visualize a new wall paint design:
- Design Concept: ${design.designName || 'Custom Makeover'}
- Primary Wall Colour: ${design.primaryColor} (${design.primaryHex})
- Secondary / Trim Tone: ${design.secondaryColor || 'Warm Ivory'} (${design.secondaryHex || '#F5F0E6'})
- Accent Detail: ${design.accentColor || 'Champagne Gold'} (${design.accentHex || '#C59B48'})
- Paint Finish: ${design.finish || 'Matte'}
${customPrompt ? `- Additional Request: ${customPrompt}` : ''}
CRITICAL INSTRUCTIONS: Preserve the room's exact layout, perspective, camera angle, furniture, doors, windows, lighting, and shadows as closely as possible. Only repaint the visible wall surfaces with natural lighting and realistic surface shading.`;

  if (provider === 'test') {
    return testAdapter.generateDesign({ imageBuffer, mimeType, design, prompt });
  }

  if (provider === 'groq' || provider === 'openrouter' || (provider === 'gemini' && !env.ai.openaiApiKey && !env.ai.hfToken)) {
    return {
      mode: 'ai_canvas_preview',
      description: `AI-guided wall preview with ${design.primaryColor} (${design.primaryHex}) in ${design.finish || 'Matte'} finish.`,
    };
  }

  if (env.ai.hfToken) {
    const hfModel = env.ai.hfImageModel || 'black-forest-labs/FLUX.1-schnell';
    const hfRes = await fetchWithTimeout(
      `https://router.huggingface.co/hf-inference/models/${hfModel}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.ai.hfToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inputs: `Photorealistic interior room design: ${design.style || 'modern luxury'} room with ${design.primaryColor} (${design.primaryHex}) painted walls in ${design.finish || 'matte'} finish, ${design.secondaryColor || 'warm ivory'} trim, ${design.accentColor || 'champagne gold'} accents, natural daylight, architectural photography.`,
        }),
      }
    );

    if (hfRes.ok) {
      const arr = await hfRes.arrayBuffer();
      const outMime = hfRes.headers.get('content-type') || 'image/png';
      return {
        buffer: Buffer.from(arr),
        mimeType: outMime,
        description: `AI concept image (${hfModel}) with ${design.primaryColor} (${design.primaryHex}) walls.`,
      };
    }

    const errText = await hfRes.text();
    if (hfRes.status === 402 || hfRes.status === 429) {
      console.error(`[AI] HF image quota/limit (${hfRes.status}).`);
      throw createAiUnavailableError(
        'AI preview generation is experiencing high demand right now. You can preview this exact colour immediately in the Room Visualizer.',
        'IMAGE_GEN_QUOTA'
      );
    }
    if (hfRes.status === 401 || hfRes.status === 403) {
      console.error(`[AI] HF auth error (${hfRes.status}).`);
      throw createAiUnavailableError(
        'AI preview generation is temporarily unavailable. You can preview this colour in the Room Visualizer.',
        'AI_AUTH_ERROR'
      );
    }
    console.error(`[AI] HF image error (${hfRes.status}):`, errText.slice(0, 120));
    throw createAiUnavailableError(
      'AI preview generation is temporarily unavailable. You can preview this colour immediately in the Room Visualizer.',
      'IMAGE_GEN_FAILED'
    );
  }

  if (provider === 'apinex') {
    const baseUrl = (env.ai.apinexBaseUrl || 'https://api.apinex.bond/v1').replace(/\/+$/, '');
    const form = new FormData();
    form.append('model', env.ai.apinexModel || 'free/gpt-6-luna');
    form.append('prompt', prompt);
    form.append('image', new Blob([imageBuffer], { type: mimeType }), 'room.png');

    const res = await fetchWithTimeout(`${baseUrl}/images/edits`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.ai.apinexApiKey}` },
      body: form,
    });

    if (!res.ok) {
      console.error(`[AI] APInex image edit error (${res.status}).`);
      throw createAiUnavailableError(
        'AI preview generation is temporarily unavailable. You can preview this exact colour immediately in the Room Visualizer.',
        'IMAGE_GEN_UNAVAILABLE'
      );
    }

    const json = await res.json();
    const b64 = json?.data?.[0]?.b64_json;
    const remoteUrl = json?.data?.[0]?.url;
    if (b64) {
      return {
        buffer: Buffer.from(b64, 'base64'),
        mimeType: 'image/png',
        description: `Concept preview with ${design.primaryColor} (${design.primaryHex}) walls.`,
      };
    }
    if (remoteUrl) {
      const imgRes = await fetchWithTimeout(remoteUrl);
      const arr = await imgRes.arrayBuffer();
      return {
        buffer: Buffer.from(arr),
        mimeType: 'image/png',
        description: `Concept preview with ${design.primaryColor} (${design.primaryHex}) walls.`,
      };
    }
    throw createAiUnavailableError(
      'AI preview generation is temporarily unavailable. You can preview this colour immediately in the Room Visualizer.',
      'IMAGE_GEN_EMPTY'
    );
  }

  const form = new FormData();
  form.append('model', env.ai.openaiImageModel);
  form.append('prompt', prompt);
  form.append('image', new Blob([imageBuffer], { type: mimeType }), 'room.png');

  const res = await fetchWithTimeout('https://api.openai.com/v1/images/edits', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.ai.openaiApiKey}` },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`[AI] OpenAI image edit error (${res.status}):`, errText.slice(0, 160));
    throw createAiUnavailableError(
      'AI preview generation is temporarily unavailable. You can preview this colour immediately in the Room Visualizer.',
      'IMAGE_GEN_FAILED'
    );
  }

  const json = await res.json();
  const b64 = json?.data?.[0]?.b64_json;
  const remoteUrl = json?.data?.[0]?.url;

  if (b64) {
    return {
      buffer: Buffer.from(b64, 'base64'),
      mimeType: 'image/png',
      description: `Concept preview with ${design.primaryColor} (${design.primaryHex}) walls.`,
    };
  }
  if (remoteUrl) {
    const imgRes = await fetchWithTimeout(remoteUrl);
    const arr = await imgRes.arrayBuffer();
    return {
      buffer: Buffer.from(arr),
      mimeType: 'image/png',
      description: `Concept preview with ${design.primaryColor} (${design.primaryHex}) walls.`,
    };
  }

  throw createAiUnavailableError(
    'The AI image generator returned an empty response. Please try the Canvas Paint Editor.',
    'IMAGE_GEN_EMPTY'
  );
}

module.exports = {
  setTestAdapter,
  resolveProvider,
  loadImageBufferFromUrl,
  analyzeRoomImage,
  chatWithContext,
  generateRoomMakeover,
};
