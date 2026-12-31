const { connectDB, disconnectDB } = require('../config/db');
const { seedDatabaseIfEmpty } = require('./seedData');

async function runSeed() {
  try {
    await connectDB();
    await seedDatabaseIfEmpty();
    console.log('Database seeding completed.');
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('Seeding error:', err);
    process.exit(1);
  }
}

runSeed();
