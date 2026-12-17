/**
 * Maintenance script: removes an existing Super Admin account matching SUPER_ADMIN_EMAIL
 * so the bootstrap process can recreate it cleanly if needed.
 *
 * Run with: node src/config/resetSuperAdmin.js
 */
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
const targetEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();

if (!MONGO_URI) {
  console.error(
    '❌ No MongoDB URI found in environment (tried MONGO_URI, MONGODB_URI, DATABASE_URL).'
  );
  process.exit(1);
}

if (!targetEmail) {
  console.error('❌ SUPER_ADMIN_EMAIL must be set in environment to target a Super Admin account.');
  process.exit(1);
}

try {
  await mongoose.connect(MONGO_URI);
  console.log('✅ Connected to MongoDB');

  const result = await mongoose.connection
    .collection('users')
    .deleteOne({ role: 'superAdmin', email: targetEmail });

  console.log(
    result.deletedCount === 1
      ? `🗑️ Deleted Super Admin (${targetEmail}) — restart the server to re-seed from environment variables.`
      : `ℹ️ Super Admin (${targetEmail}) not found (nothing to delete).`
  );
} catch (error) {
  console.error('❌ Failed to reset Super Admin:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
