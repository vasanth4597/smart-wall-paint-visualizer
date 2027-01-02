const env = require('./config/env');
const { connectDB } = require('./config/db');
const { seedDatabaseIfEmpty } = require('./utils/seedData');
const app = require('./app');

async function startServer() {
  try {
    await connectDB();
    await seedDatabaseIfEmpty();

    const server = app.listen(env.port, '0.0.0.0', () => {
      console.log(`SMART WALL API running on port ${env.port} (${env.nodeEnv})`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(
          `Port ${env.port} is already in use. Stop the existing backend process or set a different PORT in backend/.env.`
        );
      } else {
        console.error('Server runtime error:', err);
      }
      process.exit(1);
    });
  } catch (err) {
    console.error('Failed to start SMART WALL server:', err);
    process.exit(1);
  }
}

startServer();
