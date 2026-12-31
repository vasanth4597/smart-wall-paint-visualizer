const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const env = require('../config/env');

const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

function hasCloudinaryConfig() {
  return Boolean(
    env.cloudinary.cloudName &&
      env.cloudinary.apiKey &&
      env.cloudinary.apiSecret
  );
}

function ensureLocalUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

async function saveImageBuffer(buffer, mimetype, folder = 'smart-wall/rooms') {
  if (hasCloudinaryConfig()) {
    const cloudinary = require('cloudinary').v2;
    cloudinary.config({
      cloud_name: env.cloudinary.cloudName,
      api_key: env.cloudinary.apiKey,
      api_secret: env.cloudinary.apiSecret,
    });

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
        },
        (error, result) => {
          if (error) return reject(error);
          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            storage: 'cloudinary',
          });
        }
      );
      uploadStream.end(buffer);
    });
  }

  ensureLocalUploadsDir();
  const extMap = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
  };
  const ext = extMap[mimetype] || '.png';
  const filename = `${uuidv4()}${ext}`;
  const filepath = path.join(UPLOADS_DIR, filename);

  await fs.promises.writeFile(filepath, buffer);

  return {
    url: `/uploads/${filename}`,
    publicId: filename,
    storage: 'local',
  };
}

async function saveBase64Png(dataUrl, folder = 'smart-wall/exports') {
  const matches = /^data:image\/(png|jpeg|jpg);base64,(.+)$/.exec(dataUrl || '');
  if (!matches) {
    const err = new Error('Invalid exported image payload.');
    err.statusCode = 400;
    throw err;
  }
  const mimetype = `image/${matches[1]}`;
  const buffer = Buffer.from(matches[2], 'base64');
  return saveImageBuffer(buffer, mimetype, folder);
}

module.exports = {
  saveImageBuffer,
  saveBase64Png,
  UPLOADS_DIR,
  hasCloudinaryConfig,
};
