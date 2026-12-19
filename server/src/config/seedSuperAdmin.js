import User from '../models/User.js';
import { validatePasswordStrength } from '../utils/security.js';

/**
 * Seeds the initial Super Admin account if and only if:
 * 1. No user with role "superAdmin" currently exists in the database.
 * 2. Both SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD are configured in the environment
 *    and pass password strength validation.
 *
 * Existing Super Admin accounts and passwords are NEVER overwritten on boot unless
 * SUPER_ADMIN_RESET_ON_BOOT is explicitly set to "true" with valid credentials.
 */
const seedSuperAdmin = async () => {
  try {
    const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.SUPER_ADMIN_PASSWORD;
    const name = process.env.SUPER_ADMIN_NAME?.trim() || 'Super Admin';
    const resetOnBoot = process.env.SUPER_ADMIN_RESET_ON_BOOT === 'true';

    const existingSuperAdmin = await User.findOne({ role: 'superAdmin' }).select('_id');
    if (existingSuperAdmin) {
      if (!resetOnBoot || !email || !password) {
        return;
      }

      const strengthCheck = validatePasswordStrength(password);
      if (!strengthCheck.valid) {
        if (process.env.NODE_ENV !== 'test') {
          console.warn(
            `⚠️ Skipping Super Admin password rotation: ${strengthCheck.message}`
          );
        }
        return;
      }

      const existing =
        (await User.findOne({ email, role: 'superAdmin' }).select(
          '+password +failedLoginAttempts +lockUntil +resetPasswordToken +resetPasswordExpire'
        )) ||
        (await User.findOne({ role: 'superAdmin' }).select(
          '+password +failedLoginAttempts +lockUntil +resetPasswordToken +resetPasswordExpire'
        ));

      if (!existing) {
        return;
      }

      let canUpdateEmail = false;
      if (existing.email !== email) {
        const emailConflict = await User.findOne({
          email,
          _id: { $ne: existing._id },
        })
          .select('_id role')
          .lean();
        if (emailConflict) {
          if (process.env.NODE_ENV !== 'test') {
            console.warn(
              `⚠️ Skipping Super Admin email update: another account already owns ${email} (role: ${emailConflict.role}).`
            );
          }
        } else {
          canUpdateEmail = true;
        }
      }

      if (await existing.matchPassword(password)) {
        const updates = {};
        if (existing.failedLoginAttempts > 0 || existing.lockUntil) {
          updates.failedLoginAttempts = 0;
          updates.lockUntil = null;
        }
        if (canUpdateEmail) {
          updates.email = email;
        }
        if (Object.keys(updates).length > 0) {
          await User.updateOne({ _id: existing._id }, { $set: updates });
          if (process.env.NODE_ENV !== 'test') {
            console.log(
              '✅ Super Admin account state synchronized from environment configuration.'
            );
          }
        }
        return;
      }

      if (canUpdateEmail) {
        existing.email = email;
      }
      existing.password = password;
      existing.passwordChangedAt = new Date();
      existing.failedLoginAttempts = 0;
      existing.lockUntil = null;
      existing.resetPasswordToken = undefined;
      existing.resetPasswordExpire = undefined;
      await existing.save();

      if (process.env.NODE_ENV !== 'test') {
        console.log(
          '✅ Super Admin password rotated from environment configuration. Unset SUPER_ADMIN_RESET_ON_BOOT after deployment.'
        );
      }
      return;
    }

    if (!email || !password) {
      if (process.env.NODE_ENV !== 'test') {
        console.warn(
          '⚠️ No Super Admin found. Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD in the environment to seed one.'
        );
      }
      return;
    }

    const strengthCheck = validatePasswordStrength(password);
    if (!strengthCheck.valid) {
      if (process.env.NODE_ENV !== 'test') {
        console.warn(
          `⚠️ Skipping Super Admin bootstrap: ${strengthCheck.message}`
        );
      }
      return;
    }

    const conflictingUser = await User.findOne({ email }).select('_id role');
    if (conflictingUser) {
      if (process.env.NODE_ENV !== 'test') {
        console.warn(
          `⚠️ Skipping Super Admin bootstrap: an account with the configured email already exists (role: ${conflictingUser.role}).`
        );
      }
      return;
    }

    await User.create({
      name,
      email,
      password, // Plain text; User model pre-save hook hashes it cleanly
      role: 'superAdmin',
      verificationStatus: 'verified',
      planName: 'none',
      planStatus: 'none',
      paymentStatus: 'none',
      tokens: 999999,
    });

    if (process.env.NODE_ENV !== 'test') {
      console.log('✅ Initial Super Admin account seeded.');
    }
  } catch (err) {
    console.error('❌ Super Admin seed error:', err.message);
  }
};

export default seedSuperAdmin;
