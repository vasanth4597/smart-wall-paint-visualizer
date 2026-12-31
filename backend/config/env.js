const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:4200',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/smart-wall',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',
  jwtSecret: process.env.JWT_SECRET || 'smart_wall_dev_secret_change_in_production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  maxFileSizeMb: parseInt(process.env.MAX_FILE_SIZE_MB || '10', 10),
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
  rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '300', 10),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  ai: {
    provider: process.env.AI_PROVIDER || 'auto',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiTextModel: process.env.GEMINI_TEXT_MODEL || 'gemini-3.5-flash-lite',
    geminiImageModel: process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image',
    openrouterApiKey: process.env.OPENROUTER_API_KEY || '',
    openrouterModel: process.env.OPENROUTER_MODEL || 'nvidia/nemotron-3.5-super-vl:free',
    groqApiKey: process.env.GROQ_API_KEY || '',
    groqModel: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
    hfToken: process.env.HF_TOKEN || '',
    hfImageModel: process.env.HF_IMAGE_MODEL || 'stabilityai/stable-diffusion-3-medium-diffusers',
    apinexApiKey: process.env.APINEX_API_KEY || '',
    apinexBaseUrl: process.env.APINEX_BASE_URL || 'https://api.apinex.bond/v1',
    apinexModel: process.env.APINEX_MODEL || 'free/gpt-6-luna',
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    openaiTextModel: process.env.OPENAI_TEXT_MODEL || 'gpt-4o-mini',
    openaiImageModel: process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1',
    timeoutMs: parseInt(process.env.AI_TIMEOUT_MS || '45000', 10),
  },
};
