const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = env.mongodbUri;

  if (env.useInMemoryDb || env.nodeEnv === 'test') {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
  } else if (
    env.nodeEnv === 'production' &&
    (!uri || uri.includes('127.0.0.1') || uri.includes('localhost'))
  ) {
    throw new Error(
      'MONGODB_URI is not configured for production. Set a valid MongoDB Atlas connection string in your hosting environment variables.'
    );
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
