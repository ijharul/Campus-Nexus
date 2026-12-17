import './env.js';
import mongoose from 'mongoose';

if (
  process.env.NODE_ENV === 'production' &&
  process.env.ALLOW_DESTRUCTIVE_SCRIPTS !== 'true'
) {
  console.error(
    '❌ Refusing to run destructive script in production. Set ALLOW_DESTRUCTIVE_SCRIPTS=true to explicitly override.'
  );
  process.exit(1);
}

const MONGO_URI =
  process.env.MONGO_URI || process.env.MONGODB_URI || process.env.DATABASE_URL;

if (!MONGO_URI) {
  console.error('❌ No MongoDB URI found in environment.');
  process.exit(1);
}

try {
  await mongoose.connect(MONGO_URI);
  console.log('✅ Connected to MongoDB');

  const result = await mongoose.connection.collection('users').deleteMany({});
  console.log(`🗑️ Deleted ${result.deletedCount} users`);
} catch (error) {
  console.error('❌ Failed to reset users:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
