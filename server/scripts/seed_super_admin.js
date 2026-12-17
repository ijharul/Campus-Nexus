import '../src/config/env.js';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import { validatePasswordStrength } from '../src/utils/security.js';

const seedSuperAdminScript = async () => {
  const mongoUri = process.env.MONGO_URI;
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD;
  const name = process.env.SUPER_ADMIN_NAME?.trim() || 'Super Admin';

  if (!mongoUri) {
    console.error('❌ MONGO_URI is not configured in the environment.');
    process.exit(1);
  }

  if (!email || !password) {
    console.error(
      '❌ SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be set in the environment.'
    );
    process.exit(1);
  }

  const strengthCheck = validatePasswordStrength(password);
  if (!strengthCheck.valid) {
    console.error(`❌ Invalid SUPER_ADMIN_PASSWORD: ${strengthCheck.message}`);
    process.exit(1);
  }

  try {
    await mongoose.connect(mongoUri);
    console.log('✅ Connected to MongoDB...');

    const existingSuperAdmin = await User.findOne({ role: 'superAdmin' }).select('_id');
    if (existingSuperAdmin) {
      console.log(
        'ℹ️ Super Admin already exists. Existing credentials will not be overwritten.'
      );
      return;
    }

    const existingByEmail = await User.findOne({ email }).select('_id role');
    if (existingByEmail) {
      console.error(
        `❌ Cannot seed Super Admin: a user with the configured email already exists (role: ${existingByEmail.role}).`
      );
      process.exitCode = 1;
      return;
    }

    await User.create({
      name,
      email,
      password, // User model pre-save hook hashes this securely
      role: 'superAdmin',
      verificationStatus: 'verified',
      planName: 'none',
      planStatus: 'none',
      paymentStatus: 'none',
      tokens: 999999,
    });

    console.log('✅ Super Admin account created.');
  } catch (error) {
    console.error('❌ Seeding failed:', error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
};

seedSuperAdminScript();
