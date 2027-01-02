const request = require('supertest');
const { connectDB, disconnectDB } = require('../config/db');
const { seedDatabaseIfEmpty } = require('../utils/seedData');
const aiService = require('../services/aiService');
const Project = require('../models/Project');
const app = require('../app');

let userToken = '';
let otherUserToken = '';
let conversationId = '';
let projectId = '';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  await connectDB();
  await seedDatabaseIfEmpty();

  const reg1 = await request(app).post('/api/auth/register').send({
    name: 'AI Tester',
    email: 'aitester@example.com',
    password: 'Password123!',
  });
  userToken = reg1.body.data.token;

  const reg2 = await request(app).post('/api/auth/register').send({
    name: 'Other AI Tester',
    email: 'otherai@example.com',
    password: 'Password123!',
  });
  otherUserToken = reg2.body.data.token;
}, 30000);

afterAll(async () => {
  aiService.setTestAdapter(null);
  await disconnectDB();
}, 15000);

describe('SmartWall AI Backend Integration Tests', () => {
  test('AI endpoints require authentication', async () => {
    const res = await request(app).post('/api/ai/chat').send({ message: 'Hello' });
    expect(res.status).toBe(401);
  });

  test('Returns clear 503 configuration notice when no AI API key is configured', async () => {
    aiService.setTestAdapter(null);
    const env = require('../config/env');
    const backup = { ...env.ai };
    env.ai.provider = 'auto';
    env.ai.apinexApiKey = '';
    env.ai.groqApiKey = '';
    env.ai.geminiApiKey = '';
    env.ai.openrouterApiKey = '';
    env.ai.openaiApiKey = '';
    try {
      const res = await request(app)
        .post('/api/ai/chat')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ message: 'Suggest suitable colour combinations' });
      expect(res.status).toBe(503);
      expect(res.body.message).toContain('SmartWall AI is temporarily unavailable');
    } finally {
      Object.assign(env.ai, backup);
    }
  });

  test('Full AI workflow: analyze room -> catalogue match -> chat -> generate design -> preserve original', async () => {
    aiService.setTestAdapter({
      async analyzeRoomImage() {
        return {
          analysis: {
            roomType: 'Living Room',
            existingWallColors: ['Warm Off-White'],
            furnitureColors: ['Natural Oak', 'Cream Linen'],
            flooringColors: ['Light Timber'],
            lighting: 'Soft natural daylight',
            interiorStyle: 'Modern Organic',
            dominantColors: ['Ivory', 'Oak'],
            accentOpportunities: 'Main sofa wall behind artwork',
            summary: 'Your living room has warm off-white walls, oak accents, and soft daylight.',
          },
          recommendations: [
            {
              designName: 'DESIGN 1: MODERN CELADON',
              primaryColor: 'Celadon Stone',
              primaryHex: '#9BB0A5',
              secondaryColor: 'Warm Ivory',
              secondaryHex: '#F7F3EB',
              accentColor: 'Champagne Gold',
              accentHex: '#C59B48',
              finish: 'Matte',
              style: 'Modern Natural',
              explanation: 'Complements your oak furniture and daylight.',
            },
            {
              designName: 'DESIGN 2: INDIGO ATELIER',
              primaryColor: 'Harbor Navy',
              primaryHex: '#2E4356',
              secondaryColor: 'Alabaster Mist',
              secondaryHex: '#EFECE6',
              accentColor: 'Mustard Gold',
              accentHex: '#C79236',
              finish: 'Eggshell',
              style: 'Architectural',
              explanation: 'Adds dramatic depth to the main feature wall.',
            },
            {
              designName: 'DESIGN 3: BESPOKE SILK',
              primaryColor: 'Custom Silk Indigo',
              primaryHex: '#24335E',
              secondaryColor: 'Warm Ivory',
              secondaryHex: '#F7F3EB',
              accentColor: 'Champagne Gold',
              accentHex: '#C59B48',
              finish: 'Satin',
              style: 'Luxury',
              explanation: 'Tailored indigo contrast.',
            },
          ],
        };
      },
      async chat({ userMessage, recommendations }) {
        return {
          reply: `Based on your room, "${recommendations?.[0]?.designName || 'Modern Celadon'}" is the most refined option for: ${userMessage}`,
          recommendations: [],
          shouldGenerateImage: false,
          targetDesignIndex: 0,
        };
      },
      async generateDesign({ design }) {
        return {
          buffer: PNG_1X1,
          mimeType: 'image/png',
          description: `Generated preview for ${design.designName}`,
        };
      },
    });

    const analyzeRes = await request(app)
      .post('/api/ai/analyze-room')
      .set('Authorization', `Bearer ${userToken}`)
      .attach('image', PNG_1X1, { filename: 'my-room.png', contentType: 'image/png' });

    expect(analyzeRes.status).toBe(200);
    expect(analyzeRes.body.data.analysis.roomType).toBe('Living Room');
    expect(analyzeRes.body.data.recommendations.length).toBe(3);
    expect(analyzeRes.body.data.recommendations[0].catalogueMatch.matched).toBe(true);
    conversationId = analyzeRes.body.data.conversationId;
    projectId = analyzeRes.body.data.projectId;
    const originalUrl = analyzeRes.body.data.imageUrl;

    const chatRes = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        conversationId,
        message: 'Which one looks more luxurious?',
      });
    expect(chatRes.status).toBe(200);
    expect(chatRes.body.data.reply).toContain('MODERN CELADON');

    const genRes = await request(app)
      .post('/api/ai/generate-design')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        conversationId,
        designIndex: 0,
      });

    expect(genRes.status).toBe(200);
    expect(genRes.body.data.generatedDesign.generatedImageUrl).toContain('/uploads/');
    expect(genRes.body.data.generatedDesign.designVersion).toBe(1);

    const updatedProj = await Project.findById(projectId);
    expect(updatedProj.originalImageUrl).toBe(originalUrl);
    expect(updatedProj.aiDesigns.length).toBe(1);

    const forbiddenGet = await request(app)
      .get(`/api/ai/conversations/${conversationId}`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(forbiddenGet.status).toBe(403);

    const ownerGet = await request(app)
      .get(`/api/ai/conversations/${conversationId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(ownerGet.status).toBe(200);
    expect(ownerGet.body.data.conversation.messages.length).toBeGreaterThanOrEqual(4);
  });
});
