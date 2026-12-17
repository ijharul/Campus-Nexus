import '../src/config/env.js';
import mongoose from 'mongoose';
import User from '../src/models/User.js';
import { validatePasswordStrength } from '../src/utils/security.js';

const rotateSuperAdminPassword = async () => {
  const mongoUri = process.env.MONGO_URI;
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const newPassword = process.env.SUPER_ADMIN_NEW_PASSWORD;

  if (!mongoUri) {
    console.error('❌ MONGO_URI is not configured in the environment.');
    process.exit(1);
  }

  if (!newPassword) {
    console.error(
      '❌ SUPER_ADMIN_NEW_PASSWORD must be set in the environment.'
    );
    process.exit(1);
  }

  const strengthCheck = validatePasswordStrength(newPassword);
  if (!strengthCheck.valid) {
    console.error(
      `❌ Invalid SUPER_ADMIN_NEW_PASSWORD: ${strengthCheck.message}`
    );
    process.exit(1);
  }

  try {
    await mongoose.connect(mongoUri);
    console.log('✅ Connected to MongoDB...');

    let superAdmin = null;
    if (email) {
      superAdmin = await User.findOne({ email, role: 'superAdmin' }).select(
        '+password +failedLoginAttempts +lockUntil +resetPasswordToken +resetPasswordExpire'
      );
    }

    if (
      !superAdmin &&
      (!email || (await User.countDocuments({ role: 'superAdmin' })) === 1)
    ) {
      superAdmin = await User.findOne({ role: 'superAdmin' }).select(
        '+password +failedLoginAttempts +lockUntil +resetPasswordToken +resetPasswordExpire'
      );
    }

    if (!superAdmin) {
      console.error(
        '❌ No matching Super Admin account found. Verify SUPER_ADMIN_EMAIL or seed a Super Admin first.'
      );
      process.exitCode = 1;
      return;
    }

    superAdmin.password = newPassword;
    superAdmin.passwordChangedAt = new Date();
    superAdmin.failedLoginAttempts = 0;
    superAdmin.lockUntil = null;
    superAdmin.resetPasswordToken = undefined;
    superAdmin.resetPasswordExpire = undefined;
    await superAdmin.save();

    console.log(
      '✅ Super Admin password rotated and previous sessions invalidated.'
    );
  } catch (error) {
    console.error('❌ Super Admin password rotation failed:', error.message);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
};

rotateSuperAdminPassword();
