import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import CollegeRequest from '../models/CollegeRequest.js';
import College from '../models/College.js';
import {
  getFrontendBaseUrl,
  isEmailConfigured,
  sendCollegeRequestAlert,
  sendPasswordResetEmail,
} from '../utils/emailService.js';
import {
  escapeRegex,
  isSafeHttpUrl,
  validatePasswordStrength,
} from '../utils/security.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ALLOWED_SELF_ROLES = ['student', 'alumni'];
const UNIFORM_RESET_MESSAGE =
  'If an account with that email exists, a password reset link has been sent.';
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
// Precomputed cost-12 bcrypt hash for constant-time comparison when account is not found
const DUMMY_PASSWORD_HASH =
  '$2a$12$hk62DF15aPvKdUJlbDMq6OLcTlCXr5u0Gb/PkNEmhuCHV/J6gzaL2';

// Generate JWT — embed id, role, and collegeId for middleware use
const generateToken = (id, role, collegeId) => {
  return jwt.sign(
    { id, role, collegeId: collegeId ?? null },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

// Helper: build consistent user payload for responses
const buildUserPayload = (user, token) => {
  // SuperAdmin is the platform owner — do not expose subscription details
  const isPlatformOwner = user.role === 'superAdmin';
  const isPlanExpired =
    !isPlatformOwner &&
    user.planStatus === 'active' &&
    Boolean(user.expiryDate) &&
    new Date(user.expiryDate).getTime() <= Date.now();
  const normalizedPlanStatus = isPlatformOwner
    ? 'none'
    : isPlanExpired
      ? 'expired'
      : user.planStatus;

  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    collegeId: user.collegeId ?? null,
    college: user.college || user.collegeId?.name || '',
    username: user.username || '',
    isPublic: user.isPublic ?? true,
    profilePicture: user.profilePicture || '',
    verificationStatus: user.verificationStatus || 'none',
    planName: isPlatformOwner ? 'none' : user.planName,
    planStatus: normalizedPlanStatus,
    paymentStatus: isPlatformOwner ? 'none' : user.paymentStatus,
    expiryDate: isPlatformOwner ? null : user.expiryDate,
    tokens: user.tokens,
    cgpa: user.cgpa ?? null,
    batch: user.batch ?? null,
    branch: user.branch || '',
    year: user.year ?? null,
    company: user.company || '',
    currentRole: user.currentRole || '',
    skills: Array.isArray(user.skills) ? user.skills : [],
    badges: Array.isArray(user.badges) ? user.badges : [],
    contributionScore: user.contributionScore ?? 0,
    impactStats: user.impactStats || {
      studentsHelped: 0,
      referralsGiven: 0,
      successfulPlacements: 0,
    },
    token,
  };
};

/**
 * @desc    Register a new user
 * @route   POST /api/auth/signup
 * @access  Public
 */
export const registerUser = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      role,
      collegeId,
      pendingCollege,
      pendingCollegeAddress,
      pendingCollegeWebsite,
      batch,
    } = req.body;

    // Validate name
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400);
      throw new Error('Please provide a valid name.');
    }
    const trimmedName = name.trim();
    if (trimmedName.length > 100) {
      res.status(400);
      throw new Error('Name must be 100 characters or fewer.');
    }

    // Validate email
    if (typeof email !== 'string' || !email.trim()) {
      res.status(400);
      throw new Error('Please provide a valid email address.');
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      res.status(400);
      throw new Error('Please provide a valid email address.');
    }

    // Enforce password strength & common-password blocklist
    const passwordCheck = validatePasswordStrength(password);
    if (!passwordCheck.valid) {
      res.status(400);
      throw new Error(passwordCheck.message);
    }

    // Strictly restrict self-registration roles to student or alumni
    if (role !== undefined && role !== '' && !ALLOWED_SELF_ROLES.includes(role)) {
      res.status(400);
      throw new Error(
        'Invalid role selected. Self-registration is only available for students and alumni.'
      );
    }
    const finalRole = ALLOWED_SELF_ROLES.includes(role) ? role : 'student';

    const userExists = await User.findOne({ email: normalizedEmail })
      .select('_id')
      .lean();
    if (userExists) {
      res.status(400);
      throw new Error('An account with this email already exists.');
    }

    const isOther = collegeId === 'other' || !collegeId;
    const trimmedPendingCollege =
      typeof pendingCollege === 'string' ? pendingCollege.trim() : '';
    const trimmedPendingAddress =
      typeof pendingCollegeAddress === 'string'
        ? pendingCollegeAddress.trim()
        : '';
    const trimmedPendingWebsite =
      typeof pendingCollegeWebsite === 'string'
        ? pendingCollegeWebsite.trim()
        : '';

    let resolvedCollegeId = null;
    let hasPendingCollegeRequest = false;

    if (!isOther) {
      if (
        typeof collegeId !== 'string' ||
        !mongoose.Types.ObjectId.isValid(collegeId)
      ) {
        res.status(400);
        throw new Error('Invalid institution selected.');
      }
      const collegeExists = await College.exists({ _id: collegeId });
      if (!collegeExists) {
        res.status(400);
        throw new Error('Selected institution was not found.');
      }
      resolvedCollegeId = collegeId;
    } else if (trimmedPendingCollege) {
      if (trimmedPendingWebsite && !isSafeHttpUrl(trimmedPendingWebsite)) {
        res.status(400);
        throw new Error(
          'Institution website must be a valid http:// or https:// URL.'
        );
      }

      const exactNameRegex = new RegExp(
        `^${escapeRegex(trimmedPendingCollege)}$`,
        'i'
      );

      // 1. Check if it already exists in the College model (case-insensitive)
      const existingCollege = await College.findOne({ name: exactNameRegex })
        .select('_id')
        .lean();
      if (existingCollege) {
        res.status(400);
        throw new Error(
          `"${trimmedPendingCollege}" is already available in the list. Please select it from the dropdown.`
        );
      }

      // 2. Check if there's already a pending request for this college; allow signup without duplicate request
      const existingRequest = await CollegeRequest.findOne({
        collegeName: exactNameRegex,
        status: 'pending',
      })
        .select('_id')
        .lean();
      hasPendingCollegeRequest = Boolean(existingRequest);
    }

    const userData = {
      name: trimmedName,
      email: normalizedEmail,
      password,
      role: finalRole,
      collegeId: resolvedCollegeId,
      pendingCollege: isOther ? trimmedPendingCollege : '',
    };

    // Set batch for alumni if provided and valid
    if (finalRole === 'alumni' && batch !== undefined && batch !== '') {
      const parsedBatch = Number.parseInt(batch, 10);
      if (
        !Number.isFinite(parsedBatch) ||
        parsedBatch < 1950 ||
        parsedBatch > 2100
      ) {
        res.status(400);
        throw new Error('Please provide a valid graduation batch year.');
      }
      userData.batch = parsedBatch;
    }

    const user = await User.create(userData);

    // Only create a formal CollegeRequest when user selected "Other", entered a college name,
    // and no pending request for that institution already exists
    if (isOther && trimmedPendingCollege && !hasPendingCollegeRequest) {
      try {
        await CollegeRequest.create({
          collegeName: trimmedPendingCollege,
          address: trimmedPendingAddress,
          website: trimmedPendingWebsite,
          requester: user._id,
        });
      } catch (requestError) {
        await User.findByIdAndDelete(user._id).catch(() => {});
        throw requestError;
      }

      // Dispatch email alert non-blocking so SMTP issues never fail signup
      sendCollegeRequestAlert({
        collegeName: trimmedPendingCollege,
        requesterEmail: normalizedEmail,
      }).catch((err) => {
        console.error('College request alert email failed:', err.message);
      });
    }

    const token = generateToken(user._id, user.role, user.collegeId);
    const payload = buildUserPayload(user, token);
    if (isOther && trimmedPendingCollege) {
      payload.collegeRequestPending = true;
    }
    res.status(201).json(payload);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Authenticate user & get token
 * @route   POST /api/auth/login
 * @access  Public
 */
export const authUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      password.length === 0
    ) {
      res.status(400);
      throw new Error('Please provide a valid email and password.');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail })
      .select('+password +failedLoginAttempts +lockUntil')
      .populate('collegeId', 'name location');

    if (!user) {
      await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
      res.status(401);
      throw new Error('Invalid email or password.');
    }

    if (user.isBlocked) {
      const suspendedErr = new Error(
        'Your account has been suspended. Please contact your administrator.'
      );
      suspendedErr.errorCode = 'ACCOUNT_SUSPENDED';
      res.status(403);
      throw suspendedErr;
    }

    if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
      const lockUntilMs = user.lockUntil.getTime();
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((lockUntilMs - Date.now()) / 1000)
      );
      const mins = Math.ceil((lockUntilMs - Date.now()) / 60000);
      const lockErr = new Error(
        `Account temporarily locked due to too many failed login attempts. Try again in ${mins} minute(s) or reset your password.`
      );
      lockErr.retryAfterSeconds = retryAfterSeconds;
      lockErr.lockedUntil = new Date(lockUntilMs).toISOString();
      res.status(423);
      throw lockErr;
    }

    const isPasswordValid = await user.matchPassword(password);
    if (!isPasswordValid) {
      const lockExpired = Boolean(
        user.lockUntil && user.lockUntil.getTime() <= Date.now()
      );
      const attempts = (lockExpired ? 0 : user.failedLoginAttempts || 0) + 1;
      const isNowLocked = attempts >= MAX_FAILED_LOGIN_ATTEMPTS;
      const lockUntil = isNowLocked
        ? new Date(Date.now() + LOCKOUT_DURATION_MS)
        : null;

      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            failedLoginAttempts: attempts,
            ...(isNowLocked ? { lockUntil } : lockExpired ? { lockUntil: null } : {}),
          },
        }
      );

      if (isNowLocked) {
        const lockUntilMs = lockUntil.getTime();
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((lockUntilMs - Date.now()) / 1000)
        );
        const mins = Math.ceil(LOCKOUT_DURATION_MS / 60000);
        const lockErr = new Error(
          `Account temporarily locked due to too many failed login attempts. Try again in ${mins} minute(s) or reset your password.`
        );
        lockErr.retryAfterSeconds = retryAfterSeconds;
        lockErr.lockedUntil = new Date(lockUntilMs).toISOString();
        res.status(423);
        throw lockErr;
      }

      res.status(401);
      throw new Error('Invalid email or password.');
    }

    if (user.failedLoginAttempts > 0 || user.lockUntil) {
      await User.updateOne(
        { _id: user._id },
        { $set: { failedLoginAttempts: 0, lockUntil: null } }
      );
    }

    const tokenCollegeId = user.collegeId?._id ?? user.collegeId ?? null;
    const token = generateToken(user._id, user.role, tokenCollegeId);
    res.json(buildUserPayload(user, token));
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Forgot Password - request reset link
 * @route   POST /api/auth/forgotpassword
 * @access  Public
 */
export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (typeof email !== 'string' || !email.trim()) {
      res.status(400);
      throw new Error('Please provide a valid email address.');
    }

    if (process.env.NODE_ENV === 'production' && !isEmailConfigured()) {
      res.status(503);
      throw new Error(
        'Password reset email service is currently unavailable. Please contact your administrator.'
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    // Return uniform 200 to prevent account enumeration and blocked-status leakage
    if (!user || user.isBlocked) {
      return res.status(200).json({
        success: true,
        message: UNIFORM_RESET_MESSAGE,
        data: UNIFORM_RESET_MESSAGE,
      });
    }

    // Generate reset token
    const resetToken = user.getResetPasswordToken();
    await user.save({ validateBeforeSave: false });

    const frontendUrl = getFrontendBaseUrl();
    const resetUrl = `${frontendUrl}/reset-password/${resetToken}`;

    try {
      await sendPasswordResetEmail({
        userEmail: user.email,
        resetUrl,
      });

      res.status(200).json({
        success: true,
        message: UNIFORM_RESET_MESSAGE,
        data: UNIFORM_RESET_MESSAGE,
      });
    } catch {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save({ validateBeforeSave: false });

      res.status(500);
      throw new Error('Email could not be sent');
    }
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Reset Password
 * @route   PUT /api/auth/resetpassword/:resettoken
 * @access  Public
 */
export const resetPassword = async (req, res, next) => {
  try {
    const { resettoken } = req.params;
    const { password } = req.body;

    if (typeof resettoken !== 'string' || !resettoken.trim()) {
      res.status(400);
      throw new Error('Invalid or expired reset token');
    }

    const passwordCheck = validatePasswordStrength(password);
    if (!passwordCheck.valid) {
      res.status(400);
      throw new Error(passwordCheck.message);
    }

    const resetPasswordToken = crypto
      .createHash('sha256')
      .update(resettoken)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpire: { $gt: Date.now() },
    }).select('+password');

    if (!user) {
      res.status(400);
      throw new Error('Invalid or expired reset token');
    }

    if (user.isBlocked) {
      res.status(403);
      throw new Error(
        'Your account has been suspended. Please contact your administrator.'
      );
    }

    if (await user.matchPassword(password)) {
      res.status(400);
      throw new Error('New password must be different from your current password.');
    }

    user.password = password;
    user.passwordChangedAt = new Date();
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password reset successful',
      data: 'Password reset successful',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Change Password for authenticated user & invalidate all other sessions
 * @route   PUT /api/auth/change-password
 * @access  Private
 */
export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (
      typeof currentPassword !== 'string' ||
      typeof newPassword !== 'string' ||
      currentPassword.length === 0 ||
      newPassword.length === 0
    ) {
      res.status(400);
      throw new Error('Current password and new password are required.');
    }

    const passwordCheck = validatePasswordStrength(newPassword);
    if (!passwordCheck.valid) {
      res.status(400);
      throw new Error(passwordCheck.message);
    }

    const user = await User.findById(req.user._id)
      .select('+password')
      .populate('collegeId', 'name location');

    if (!user) {
      res.status(404);
      throw new Error('User not found.');
    }

    const isCurrentMatch = await user.matchPassword(currentPassword);
    if (!isCurrentMatch) {
      const invalidPasswordErr = new Error('Current password is incorrect.');
      invalidPasswordErr.errorCode = 'INVALID_CURRENT_PASSWORD';
      res.status(401);
      throw invalidPasswordErr;
    }

    if (await user.matchPassword(newPassword)) {
      res.status(400);
      throw new Error('New password must be different from your current password.');
    }

    user.password = newPassword;
    user.passwordChangedAt = new Date();
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    const tokenCollegeId = user.collegeId?._id ?? user.collegeId ?? null;
    const token = generateToken(user._id, user.role, tokenCollegeId);

    res.status(200).json({
      success: true,
      message:
        'Password updated successfully. All other sessions have been signed out.',
      token,
      user: buildUserPayload(user, token),
    });
  } catch (error) {
    next(error);
  }
};
