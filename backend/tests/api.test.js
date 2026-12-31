const request = require('supertest');
const mongoose = require('mongoose');
const { connectDB, disconnectDB } = require('../config/db');
const { seedDatabaseIfEmpty } = require('../utils/seedData');
const app = require('../app');

let userToken = '';
let otherUserToken = '';
let adminToken = '';
let createdProjectId = '';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  await connectDB();
  await seedDatabaseIfEmpty();

  const adminLogin = await request(app).post('/api/auth/login').send({
    email: 'admin@smartwall.app',
    password: 'Admin@1234',
  });
  adminToken = adminLogin.body.data.token;
}, 30000);

afterAll(async () => {
  await disconnectDB();
}, 15000);

describe('SMART WALL Backend API Integration Tests', () => {
  test('GET /api/health returns healthy status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
  });

  test('POST /api/auth/register creates user and returns JWT', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Clara Designer',
      email: 'clara@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.passwordHash).toBeUndefined();
    userToken = res.body.data.token;
  });

  test('POST /api/auth/register rejects duplicate email', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Clara Duplicate',
      email: 'clara@example.com',
      password: 'Password123!',
    });
    expect(res.status).toBe(409);
  });

  test('POST /api/auth/login authenticates valid user and rejects invalid password', async () => {
    const badRes = await request(app).post('/api/auth/login').send({
      email: 'clara@example.com',
      password: 'WrongPassword',
    });
    expect(badRes.status).toBe(401);

    const goodRes = await request(app).post('/api/auth/login').send({
      email: 'clara@example.com',
      password: 'Password123!',
    });
    expect(goodRes.status).toBe(200);
    expect(goodRes.body.data.token).toBeTruthy();

    const otherReg = await request(app).post('/api/auth/register').send({
      name: 'Other User',
      email: 'other@example.com',
      password: 'Password123!',
    });
    otherUserToken = otherReg.body.data.token;
  });

  test('GET /api/auth/profile requires JWT and returns profile', async () => {
    const unauth = await request(app).get('/api/auth/profile');
    expect(unauth.status).toBe(401);

    const authRes = await request(app)
      .get('/api/auth/profile')
      .set('Authorization', `Bearer ${userToken}`);
    expect(authRes.status).toBe(200);
    expect(authRes.body.data.user.email).toBe('clara@example.com');
  });

  test('POST /api/projects/upload validates file type and accepts PNG', async () => {
    const invalidRes = await request(app)
      .post('/api/projects/upload')
      .set('Authorization', `Bearer ${userToken}`)
      .attach('image', Buffer.from('not an image'), {
        filename: 'test.txt',
        contentType: 'text/plain',
      });
    expect(invalidRes.status).toBe(400);

    const pngBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );
    const validRes = await request(app)
      .post('/api/projects/upload')
      .set('Authorization', `Bearer ${userToken}`)
      .attach('image', pngBuffer, {
        filename: 'living-room.png',
        contentType: 'image/png',
      });
    expect(validRes.status).toBe(201);
    expect(validRes.body.data.imageUrl).toContain('/uploads/');
  });

  test('Projects CRUD, ownership enforcement, duplicate, and export', async () => {
    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        projectName: 'Sunlit Living Room',
        originalImageUrl: '/uploads/sample-room.png',
        originalWidth: 1200,
        originalHeight: 800,
        wallMasks: [
          {
            id: 'wall-1',
            name: 'Main Wall',
            type: 'polygon',
            mode: 'add',
            points: [
              { x: 100, y: 100 },
              { x: 900, y: 100 },
              { x: 900, y: 600 },
              { x: 100, y: 600 },
            ],
            closed: true,
          },
        ],
      });

    expect(createRes.status).toBe(201);
    createdProjectId = createRes.body.data.project._id;

    const forbiddenGet = await request(app)
      .get(`/api/projects/${createdProjectId}`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(forbiddenGet.status).toBe(403);

    const updateRes = await request(app)
      .put(`/api/projects/${createdProjectId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        projectName: 'Sunlit Living Room v2',
        selectedColors: [{ regionId: 'wall-1', hexCode: '#7E9686', name: 'Sage Sanctuary' }],
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.project.projectName).toBe('Sunlit Living Room v2');

    const dupRes = await request(app)
      .post(`/api/projects/${createdProjectId}/duplicate`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(dupRes.status).toBe(201);
    expect(dupRes.body.data.project.projectName).toContain('(Copy)');

    const exportRes = await request(app)
      .post(`/api/projects/${createdProjectId}/export`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        imageDataUrl:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      });
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.data.finalImageUrl).toContain('/uploads/');
  });

  test('Colors & Patterns seeded with 50+ colors and 8 patterns', async () => {
    const colorsRes = await request(app).get('/api/colors');
    expect(colorsRes.status).toBe(200);
    expect(colorsRes.body.data.colors.length).toBeGreaterThanOrEqual(50);

    const patternsRes = await request(app).get('/api/patterns');
    expect(patternsRes.status).toBe(200);
    expect(patternsRes.body.data.patterns.length).toBeGreaterThanOrEqual(8);
  });

  test('Admin routes enforce admin role and return live database metrics', async () => {
    const userAttempt = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${userToken}`);
    expect(userAttempt.status).toBe(403);

    const adminDash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDash.status).toBe(200);
    expect(adminDash.body.data.stats.totalUsers).toBeGreaterThanOrEqual(3);
    expect(adminDash.body.data.stats.activeColors).toBeGreaterThanOrEqual(50);

    const createColorRes = await request(app)
      .post('/api/colors')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Studio Ivory Test',
        hexCode: '#FAF7F0',
        category: 'Neutral',
        brand: 'Atelier Pigments (Sample)',
      });
    expect(createColorRes.status).toBe(201);
  });
});
