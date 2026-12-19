import mongoose from 'mongoose';
import User from '../models/User.js';
import College from '../models/College.js';
import PlacementDrive from '../models/PlacementDrive.js';
import Notification from '../models/Notification.js';
import ChatRequest from '../models/ChatRequest.js';
import Mentorship from '../models/Mentorship.js';
import Referral from '../models/Referral.js';
import Goal from '../models/Goal.js';
import CollegeRequest from '../models/CollegeRequest.js';
import { disconnectUserSockets } from '../services/socketService.js';
import { createNotify, createBulkNotify } from '../utils/notification.js';
import {
  escapeRegex,
  isSafeHttpUrl,
  uploadToCloudinary,
  parsePagination,
} from '../utils/security.js';
import { validateFileSignature } from '../middlewares/uploadMiddleware.js';

const PUBLIC_PROFILE_FIELDS =
  'name username profilePicture role collegeId college currentRole company bio skills batch branch year experience projects socialLinks badges impactStats contributionScore verificationStatus ratings testimonials isPublic';

const DIRECTORY_SAME_COLLEGE_FIELDS =
  'name email username profilePicture role collegeId college currentRole company bio skills batch branch year verificationStatus badges contributionScore impactStats isOnline ratings isPublic';

const DIRECTORY_GLOBAL_FIELDS =
  'name username profilePicture role collegeId college currentRole company bio skills batch branch year verificationStatus badges contributionScore impactStats isOnline ratings isPublic';

const AUTH_SAME_COLLEGE_PROFILE_FIELDS =
  'name email username profilePicture role collegeId college currentRole company bio skills batch branch year cgpa careerGoal experience projects socialLinks badges impactStats contributionScore verificationStatus ratings testimonials isPublic resume isOnline lastSeen createdAt';

const hasSameCollege = (userA, userB) =>
  Boolean(
    userA?.collegeId &&
      userB?.collegeId &&
      (userA.collegeId._id || userA.collegeId).toString() ===
        (userB.collegeId._id || userB.collegeId).toString()
  );

const isPlanExpired = (u) =>
  u.role !== 'superAdmin' &&
  u.planStatus === 'active' &&
  Boolean(u.expiryDate) &&
  new Date(u.expiryDate).getTime() <= Date.now();

const userPayload = (u) => {
  const isPlatformOwner = u.role === 'superAdmin';
  const effectivePlanStatus = isPlatformOwner
    ? 'none'
    : isPlanExpired(u)
      ? 'expired'
      : u.planStatus;
  return {
    _id: u._id,
    name: u.name,
    email: u.email,
    role: u.role,
    username: u.username || '',
    isPublic: u.isPublic ?? true,
    contributionScore: u.contributionScore ?? 0,
    badges: Array.isArray(u.badges) ? u.badges : [],
    verificationStatus: u.verificationStatus || 'none',
    aiCallsToday: u.aiCallsToday ?? 0,
    tokens: u.tokens ?? 0,
    planName: isPlatformOwner ? 'none' : u.planName,
    planStatus: effectivePlanStatus,
    paymentStatus: isPlatformOwner ? 'none' : u.paymentStatus,
    expiryDate: isPlatformOwner ? null : u.expiryDate,
    bio: u.bio || '',
    skills: Array.isArray(u.skills) ? u.skills : [],
    company: u.company || '',
    collegeId: u.collegeId ?? null,
    college: u.college || '',
    pendingCollege: u.pendingCollege || '',
    currentRole: u.currentRole || '',
    experience: Array.isArray(u.experience) ? u.experience : [],
    projects: Array.isArray(u.projects) ? u.projects : [],
    socialLinks: Array.isArray(u.socialLinks) ? u.socialLinks : [],
    batch: u.batch ?? null,
    branch: u.branch || '',
    year: u.year ?? null,
    cgpa: u.cgpa ?? null,
    careerGoal: u.careerGoal || '',
    profilePicture: u.profilePicture || '',
    resume: u.resume || '',
    impactStats: u.impactStats || {
      studentsHelped: 0,
      referralsGiven: 0,
      successfulPlacements: 0,
    },
    ratings: Array.isArray(u.ratings) ? u.ratings : [],
    testimonials: Array.isArray(u.testimonials) ? u.testimonials : [],
  };
};

/** GET /api/users/profile */
export const getUserProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate(
      'collegeId',
      'name location'
    );
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }
    if (isPlanExpired(user)) {
      await User.updateOne(
        { _id: user._id, planStatus: 'active' },
        { $set: { planStatus: 'expired' } }
      );
      user.planStatus = 'expired';
    }
    res.json(userPayload(user));
  } catch (error) {
    next(error);
  }
};

/** PUT /api/users/profile */
export const updateUserProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    // Strict allowlist of string scalar fields (paid mentorship fields excluded)
    const stringFields = [
      'name',
      'bio',
      'company',
      'college',
      'currentRole',
      'branch',
      'careerGoal',
    ];
    for (const field of stringFields) {
      if (req.body[field] !== undefined) {
        if (typeof req.body[field] !== 'string') {
          res.status(400);
          throw new Error(`Invalid value for ${field}.`);
        }
        const trimmed = req.body[field].trim();
        if (field === 'name' && !trimmed) {
          res.status(400);
          throw new Error('Name cannot be empty.');
        }
        user[field] = trimmed;
      }
    }

    // Numeric scalar fields: batch, year, cgpa
    if (req.body.batch !== undefined) {
      if (req.body.batch === '' || req.body.batch === null) {
        user.batch = undefined;
      } else {
        const parsedBatch = Number.parseInt(req.body.batch, 10);
        if (
          !Number.isFinite(parsedBatch) ||
          parsedBatch < 1950 ||
          parsedBatch > 2100
        ) {
          res.status(400);
          throw new Error('Batch year must be between 1950 and 2100.');
        }
        user.batch = parsedBatch;
      }
    }

    if (req.body.year !== undefined) {
      if (req.body.year === '' || req.body.year === null) {
        user.year = undefined;
      } else {
        const parsedYear = Number.parseInt(req.body.year, 10);
        if (
          !Number.isFinite(parsedYear) ||
          parsedYear < 1 ||
          parsedYear > 10
        ) {
          res.status(400);
          throw new Error('Academic year must be between 1 and 10.');
        }
        user.year = parsedYear;
      }
    }

    if (req.body.cgpa !== undefined) {
      if (req.body.cgpa === '' || req.body.cgpa === null) {
        user.cgpa = undefined;
      } else {
        const parsedCgpa = Number(req.body.cgpa);
        if (!Number.isFinite(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
          res.status(400);
          throw new Error('CGPA must be a number between 0 and 10.');
        }
        user.cgpa = parsedCgpa;
      }
    }

    if (req.body.isPublic !== undefined) {
      if (typeof req.body.isPublic === 'boolean') {
        user.isPublic = req.body.isPublic;
      } else if (req.body.isPublic === 'true' || req.body.isPublic === 'false') {
        user.isPublic = req.body.isPublic === 'true';
      } else {
        res.status(400);
        throw new Error('isPublic must be a boolean.');
      }
    }

    // Skills array or comma-separated string
    if (req.body.skills !== undefined) {
      let rawSkills = req.body.skills;
      if (typeof rawSkills === 'string') {
        const trimmed = rawSkills.trim();
        if (trimmed.startsWith('[')) {
          try {
            rawSkills = JSON.parse(trimmed);
          } catch {
            rawSkills = trimmed.split(',');
          }
        } else {
          rawSkills = trimmed ? trimmed.split(',') : [];
        }
      }
      if (!Array.isArray(rawSkills)) {
        res.status(400);
        throw new Error('Skills must be a list of strings.');
      }
      user.skills = rawSkills
        .filter((s) => typeof s === 'string')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 50);
    }

    // Rich array fields: experience, projects, socialLinks
    if (req.body.experience !== undefined) {
      let parsed = req.body.experience;
      if (typeof parsed === 'string') {
        try {
          parsed = JSON.parse(parsed);
        } catch {
          res.status(400);
          throw new Error('Invalid experience payload.');
        }
      }
      if (!Array.isArray(parsed)) {
        res.status(400);
        throw new Error('Experience must be an array.');
      }
      user.experience = parsed.slice(0, 30).map((item) => ({
        role: typeof item?.role === 'string' ? item.role.trim() : '',
        company: typeof item?.company === 'string' ? item.company.trim() : '',
        duration:
          typeof item?.duration === 'string' ? item.duration.trim() : '',
        description:
          typeof item?.description === 'string' ? item.description.trim() : '',
      }));
    }

    if (req.body.projects !== undefined) {
      let parsed = req.body.projects;
      if (typeof parsed === 'string') {
        try {
          parsed = JSON.parse(parsed);
        } catch {
          res.status(400);
          throw new Error('Invalid projects payload.');
        }
      }
      if (!Array.isArray(parsed)) {
        res.status(400);
        throw new Error('Projects must be an array.');
      }
      user.projects = parsed.slice(0, 30).map((item) => ({
        title: typeof item?.title === 'string' ? item.title.trim() : '',
        techStack: Array.isArray(item?.techStack)
          ? item.techStack
              .filter((t) => typeof t === 'string')
              .map((t) => t.trim())
              .filter(Boolean)
          : typeof item?.techStack === 'string'
            ? item.techStack
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean)
            : [],
        description:
          typeof item?.description === 'string' ? item.description.trim() : '',
      }));
    }

    if (req.body.socialLinks !== undefined) {
      let parsed = req.body.socialLinks;
      if (typeof parsed === 'string') {
        try {
          parsed = JSON.parse(parsed);
        } catch {
          res.status(400);
          throw new Error('Invalid socialLinks payload.');
        }
      }
      if (!Array.isArray(parsed)) {
        res.status(400);
        throw new Error('socialLinks must be an array.');
      }

      const sanitizedLinks = [];
      for (const link of parsed.slice(0, 15)) {
        const platform =
          typeof link?.platform === 'string' ? link.platform.trim() : '';
        const url = typeof link?.url === 'string' ? link.url.trim() : '';
        if (!platform) continue;
        if (url && !isSafeHttpUrl(url)) {
          res.status(400);
          throw new Error(
            `Invalid URL for ${platform}. Only http:// and https:// links are allowed.`
          );
        }
        sanitizedLinks.push({ platform, url });
      }
      user.socialLinks = sanitizedLinks;
    }

    // Handle simultaneous avatar & resume uploads (and backward-compatible `file`)
    const avatarFile = req.files?.avatar?.[0] || null;
    const resumeFile = req.files?.resume?.[0] || null;
    const legacyFile = req.files?.file?.[0] || req.file || null;

    let resolvedAvatar = avatarFile;
    let resolvedResume = resumeFile;

    if (legacyFile) {
      if (legacyFile.mimetype.startsWith('image/') && !resolvedAvatar) {
        resolvedAvatar = legacyFile;
      } else if (!legacyFile.mimetype.startsWith('image/') && !resolvedResume) {
        resolvedResume = legacyFile;
      }
    }

    // Validate BOTH files BEFORE uploading either to Cloudinary
    if (resolvedAvatar) {
      if (
        !resolvedAvatar.mimetype.startsWith('image/') ||
        !validateFileSignature(resolvedAvatar)
      ) {
        res.status(400);
        throw new Error(
          'Invalid avatar file. Please upload a valid JPEG, PNG, WebP, or GIF image.'
        );
      }
    }

    if (resolvedResume) {
      if (
        resolvedResume.mimetype !== 'application/pdf' ||
        !validateFileSignature(resolvedResume)
      ) {
        res.status(400);
        throw new Error('Invalid resume file. Please upload a valid PDF.');
      }
    }

    if (resolvedAvatar) {
      const result = await uploadToCloudinary(resolvedAvatar.buffer, {
        resource_type: 'image',
        folder: 'campus-nexus/avatars',
        transformation: [
          { width: 400, height: 400, crop: 'fill', gravity: 'face' },
          { quality: 'auto', fetch_format: 'auto' },
        ],
      });
      user.profilePicture = result.secure_url;
    }

    if (resolvedResume) {
      const result = await uploadToCloudinary(resolvedResume.buffer, {
        resource_type: 'auto',
        folder: 'campus-nexus/resumes',
      });
      user.resume = result.secure_url;
    }

    // Never persist empty/blank username onto the sparse unique index
    if (
      user.username === '' ||
      user.username === null ||
      (typeof user.username === 'string' && !user.username.trim())
    ) {
      user.username = undefined;
    }

    await user.save();
    const updated = await User.findById(user._id).populate(
      'collegeId',
      'name location'
    );
    res.json(userPayload(updated));
  } catch (error) {
    next(error);
  }
};

/** GET /api/users — college-scoped directory (or ?global=true) */
export const getUsers = async (req, res, next) => {
  try {
    const rawSkills =
      typeof req.query.skills === 'string' ? req.query.skills.trim() : '';
    const rawCompany =
      typeof req.query.company === 'string' ? req.query.company.trim() : '';
    const rawRole =
      typeof req.query.role === 'string' ? req.query.role.trim() : '';
    const isGlobal =
      typeof req.query.global === 'string' && req.query.global === 'true';

    const query = {
      isBlocked: { $ne: true },
      role: { $in: ['student', 'alumni'] },
    };

    if (!isGlobal) {
      if (!req.user.collegeId) {
        return res.json([]);
      }
      query.collegeId = req.user.collegeId;
    } else if (req.user.role !== 'superAdmin') {
      // Hide private profiles (isPublic: false) from other colleges in global directory
      query.$and = [
        ...(query.$and || []),
        {
          $or: [
            { isPublic: { $ne: false } },
            ...(req.user.collegeId ? [{ collegeId: req.user.collegeId }] : []),
          ],
        },
      ];
    }

    if (rawCompany) {
      query.company = { $regex: escapeRegex(rawCompany), $options: 'i' };
    }

    if (rawSkills) {
      const terms = rawSkills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 20);
      if (terms.length > 0) {
        query.skills = {
          $in: terms.map((s) => new RegExp(escapeRegex(s), 'i')),
        };
      }
    }

    // Omit email on cross-college global directory queries to prevent bulk email harvesting
    const selectFields = isGlobal
      ? DIRECTORY_GLOBAL_FIELDS
      : DIRECTORY_SAME_COLLEGE_FIELDS;

    if (rawRole === 'top_mentors') {
      query.role = 'alumni';
      const { limit, skip } = parsePagination(req.query, 10, 50);
      const mentors = await User.find(query)
        .select(selectFields)
        .populate('collegeId', 'name location')
        .sort({ contributionScore: -1, 'impactStats.studentsHelped': -1 })
        .skip(skip)
        .limit(limit)
        .lean();
      return res.json(mentors);
    }

    if (rawRole === 'student' || rawRole === 'alumni') {
      query.role = rawRole;
    }

    const { limit, skip } = parsePagination(req.query, 50, 100);
    const users = await User.find(query)
      .select(selectFields)
      .populate('collegeId', 'name location')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    res.json(users);
  } catch (error) {
    next(error);
  }
};

/** GET /api/users/all — admin panel */
export const getAllUsers = async (req, res, next) => {
  try {
    const { _id: userId, role: userRole, collegeId: userCollegeId } = req.user;
    const query = { _id: { $ne: userId } };

    if (userRole === 'collegeAdmin') {
      if (!userCollegeId) {
        return res.json([]);
      }
      query.collegeId = userCollegeId;
      query.role = { $in: ['student', 'alumni'] };
    }

    const users = await User.find(query)
      .select('-password -resetPasswordToken -resetPasswordExpire')
      .populate('collegeId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    res.json(users);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Approve or reject an alumni (collegeAdmin/superAdmin)
 * @route   PUT /api/users/:id/approve
 * @body    { approved: true | false }
 */
export const approveAlumni = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400);
      throw new Error('Invalid user ID.');
    }

    if (typeof req.body?.approved !== 'boolean') {
      res.status(400);
      throw new Error('approved must be a boolean value.');
    }

    const approved = req.body.approved;
    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404);
      throw new Error('User not found.');
    }
    if (user.role !== 'alumni') {
      res.status(400);
      throw new Error('User is not an alumni.');
    }

    // Strict tenant isolation: collegeAdmin MUST have a truthy matching collegeId
    if (
      req.user.role === 'collegeAdmin' &&
      !hasSameCollege(req.user, user)
    ) {
      res.status(403);
      throw new Error('You can only manage alumni from your college.');
    }

    user.isApproved = approved;
    await user.save();

    await createNotify({
      recipient: user._id,
      sender: req.user._id,
      type: approved ? 'request_accepted' : 'request_rejected',
      message: `Your alumni status was ${approved ? 'approved' : 'rejected'} by your institution.`,
      link: '/profile',
    });

    res.json({
      message: `Alumni ${approved ? 'approved' : 'rejected'} successfully.`,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        isApproved: user.isApproved,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get a single user's profile (authenticated lookup)
 * @route   GET /api/users/:id/profile
 * @access  Private
 */
export const getUserById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(404);
      throw new Error('User not found.');
    }

    const isSelf = req.params.id === req.user._id.toString();
    const callerRole = req.user.role;
    const isAdmin = callerRole === 'superAdmin' || callerRole === 'collegeAdmin';

    const target = await User.findById(req.params.id)
      .select(AUTH_SAME_COLLEGE_PROFILE_FIELDS + ' isBlocked')
      .populate('collegeId', 'name location')
      .lean();

    if (!target) {
      res.status(404);
      throw new Error('User not found.');
    }

    // Non-admins cannot inspect admin accounts or blocked accounts (except self)
    if (!isSelf && !isAdmin) {
      if (
        ['superAdmin', 'collegeAdmin'].includes(target.role) ||
        target.isBlocked
      ) {
        res.status(404);
        throw new Error('User not found.');
      }

      const sameCollege = hasSameCollege(req.user, target);
      if (!sameCollege && target.isPublic === false) {
        res.status(403);
        throw new Error('This profile is private.');
      }

      if (sameCollege) {
        const { isBlocked: _blocked, ...sameCollegeProfile } = target;
        return res.json(sameCollegeProfile);
      }

      // Omit sensitive / internal fields on cross-college views
      const {
        isBlocked: _blocked,
        email: _email,
        resume: _resume,
        cgpa: _cgpa,
        careerGoal: _careerGoal,
        isOnline: _isOnline,
        lastSeen: _lastSeen,
        ...crossCollegeProfile
      } = target;
      return res.json(crossCollegeProfile);
    }

    // collegeAdmin cannot view other admins, cross-college blocked users, or non-public cross-college users
    if (callerRole === 'collegeAdmin' && !isSelf) {
      if (['superAdmin', 'collegeAdmin'].includes(target.role)) {
        res.status(403);
        throw new Error('Unauthorized to view this account.');
      }
      const sameCollege = hasSameCollege(req.user, target);
      if (!sameCollege && target.isBlocked) {
        res.status(404);
        throw new Error('User not found.');
      }
      if (!sameCollege && target.isPublic === false) {
        res.status(403);
        throw new Error('You can only view users from your own college.');
      }
      if (sameCollege) {
        const { isBlocked: _blocked, ...sameCollegeProfile } = target;
        return res.json(sameCollegeProfile);
      }
      const {
        isBlocked: _blocked,
        email: _email,
        resume: _resume,
        cgpa: _cgpa,
        careerGoal: _careerGoal,
        isOnline: _isOnline,
        lastSeen: _lastSeen,
        ...crossCollegeProfile
      } = target;
      return res.json(crossCollegeProfile);
    }

    const { isBlocked: _blocked, ...safeProfile } = target;
    res.json(safeProfile);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get a single user by ID (admin use with tenant enforcement)
 * @route   GET /api/users/admin/:id
 * @access  Private/collegeAdmin or superAdmin
 */
export const getAdminUserById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400);
      throw new Error('Invalid user ID.');
    }

    const user = await User.findById(req.params.id)
      .select('-password -resetPasswordToken -resetPasswordExpire')
      .populate('collegeId', 'name location')
      .lean();

    if (!user) {
      res.status(404);
      throw new Error('User not found.');
    }

    if (req.user.role === 'collegeAdmin') {
      const isSelf = user._id.toString() === req.user._id.toString();
      if (
        !isSelf &&
        (!hasSameCollege(req.user, user) ||
          ['superAdmin', 'collegeAdmin'].includes(user.role))
      ) {
        res.status(403);
        throw new Error('You can only access users from your own college.');
      }
    }

    res.json(user);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Toggle block status of a user (superAdmin or same-college collegeAdmin)
 * @route   PUT /api/users/:id/block
 * @access  Private/superAdmin, collegeAdmin
 */
export const toggleBlockUser = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400);
      throw new Error('Invalid user ID.');
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404);
      throw new Error('User not found.');
    }
    if (user._id.toString() === req.user._id.toString()) {
      res.status(400);
      throw new Error('You cannot block your own account.');
    }
    if (user.role === 'superAdmin') {
      res.status(400);
      throw new Error('Cannot block a Super Admin.');
    }

    if (req.user.role === 'collegeAdmin') {
      if (user.role === 'collegeAdmin') {
        res.status(403);
        throw new Error('College Admins cannot block another administrator.');
      }
      if (!hasSameCollege(req.user, user)) {
        res.status(403);
        throw new Error('You can only manage users from your own college.');
      }
    }

    user.isBlocked = !user.isBlocked;
    if (user.isBlocked) {
      user.isOnline = false;
    }
    await user.save();

    if (user.isBlocked) {
      try {
        await disconnectUserSockets(user._id);
      } catch (socketErr) {
        console.error(
          'Failed to disconnect blocked user sockets:',
          socketErr.message
        );
      }
    }

    res.json({
      message: `User ${user.isBlocked ? 'blocked' : 'unblocked'} successfully.`,
      isBlocked: user.isBlocked,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Permanently delete a user (superAdmin or same-college collegeAdmin)
 * @route   DELETE /api/users/:id
 * @access  Private/superAdmin, collegeAdmin
 */
export const deleteUser = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400);
      throw new Error('Invalid user ID.');
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404);
      throw new Error('User not found.');
    }
    if (user._id.toString() === req.user._id.toString()) {
      res.status(400);
      throw new Error('You cannot delete your own account.');
    }
    if (user.role === 'superAdmin') {
      res.status(400);
      throw new Error('Cannot delete a Super Admin.');
    }

    if (req.user.role === 'collegeAdmin') {
      if (user.role === 'collegeAdmin') {
        res.status(403);
        throw new Error('College Admins cannot delete another administrator.');
      }
      if (!hasSameCollege(req.user, user)) {
        res.status(403);
        throw new Error('You can only manage users from your own college.');
      }
    }

    try {
      await disconnectUserSockets(user._id);
    } catch (socketErr) {
      console.error(
        'Failed to disconnect deleted user sockets:',
        socketErr.message
      );
    }

    await User.findByIdAndDelete(user._id);

    await Promise.all([
      College.updateMany({ adminId: user._id }, { $set: { adminId: null } }),
      PlacementDrive.updateMany(
        {
          $or: [
            { 'applications.studentId': user._id },
            { studentsAssigned: user._id },
          ],
        },
        {
          $pull: {
            applications: { studentId: user._id },
            studentsAssigned: user._id,
          },
        }
      ),
      Notification.deleteMany({
        $or: [{ recipient: user._id }, { sender: user._id }],
      }),
      ChatRequest.deleteMany({
        $or: [{ sender: user._id }, { receiver: user._id }],
      }),
      Mentorship.deleteMany({
        $or: [{ student: user._id }, { mentor: user._id }],
      }),
      Referral.deleteMany({
        $or: [{ student: user._id }, { alumni: user._id }],
      }),
      Goal.deleteMany({ studentId: user._id }),
      CollegeRequest.deleteMany({ requester: user._id, status: 'pending' }),
    ]);

    res.json({ message: 'User removed from platform successfully.' });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Request institutional verification
 * @route   POST /api/users/verify-request
 */
export const requestVerification = async (req, res, next) => {
  try {
    const { graduationYear } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) {
      res.status(404);
      throw new Error('User not found.');
    }

    if (user.verificationStatus === 'verified') {
      res.status(400);
      throw new Error('Your account is already verified.');
    }
    if (user.verificationStatus === 'pending') {
      res.status(409);
      throw new Error('A verification request is already pending review.');
    }

    if (!user.collegeId && !user.pendingCollege) {
      res.status(400);
      throw new Error('Please specify your institution name in profile first.');
    }

    let parsedGradYear;
    if (graduationYear !== undefined && graduationYear !== '') {
      parsedGradYear = Number.parseInt(graduationYear, 10);
      if (
        !Number.isFinite(parsedGradYear) ||
        parsedGradYear < 1950 ||
        parsedGradYear > 2100
      ) {
        res.status(400);
        throw new Error('Please provide a valid graduation year.');
      }
    }

    user.verificationStatus = 'pending';
    user.verificationDetails = {
      graduationYear: parsedGradYear,
      college: user.collegeId
        ? 'institutional'
        : user.pendingCollege || user.college,
    };

    await user.save();

    // Notify College Admin(s) for this institution; fallback to Super Admin only when user has no collegeId
    (async () => {
      try {
        if (user.collegeId) {
          const collegeAdmins = await User.find({
            role: 'collegeAdmin',
            collegeId: user.collegeId,
            isBlocked: { $ne: true },
          })
            .select('_id')
            .lean();

          if (collegeAdmins.length > 0) {
            await createBulkNotify(
              collegeAdmins.map((admin) => ({
                recipient: admin._id,
                sender: user._id,
                type: 'system',
                message: `New verification request from ${user.name} (${user.role}).`,
                link: '/admin/college/verification',
              }))
            );
          }
        } else {
          const superAdmins = await User.find({
            role: 'superAdmin',
            isBlocked: { $ne: true },
          })
            .select('_id')
            .lean();

          if (superAdmins.length > 0) {
            await createBulkNotify(
              superAdmins.map((admin) => ({
                recipient: admin._id,
                sender: user._id,
                type: 'system',
                message: `New Institution Onboarding Request: ${user.pendingCollege || 'Unknown'}`,
                link: '/admin/super/requests',
              }))
            );
          }
        }
      } catch (err) {
        console.error('Verification notification failed:', err.message);
      }
    })();

    res.json({
      message:
        'Verification request submitted. Your institution administrator will review your details.',
      status: 'pending',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Claim or update unique username
 * @route   PUT /api/users/username
 */
export const updateUsername = async (req, res, next) => {
  try {
    const { username } = req.body;
    if (typeof username !== 'string' || !username.trim()) {
      res.status(400);
      throw new Error('Please provide a valid username.');
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      res.status(404);
      throw new Error('User not found.');
    }

    const normalized = username.trim().toLowerCase();
    const regex = /^[a-z0-9_]{3,20}$/;
    if (!regex.test(normalized)) {
      res.status(400);
      throw new Error(
        'Username must be 3-20 characters, lowercase, and contain only letters, numbers, or underscores.'
      );
    }

    const existing = await User.findOne({ username: normalized })
      .select('_id')
      .lean();
    if (existing && existing._id.toString() !== user._id.toString()) {
      res.status(400);
      throw new Error('Username already claimed by another professional.');
    }

    user.username = normalized;
    await user.save();
    res.json({
      message: 'Handle claimed successfully.',
      username: user.username,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get user profile by username (Public Portfolio)
 * @route   GET /api/users/u/:username
 * @access  Public
 */
export const getPublicProfile = async (req, res, next) => {
  try {
    const rawUsername = req.params.username;
    if (typeof rawUsername !== 'string' || !rawUsername.trim()) {
      res.status(404);
      throw new Error('Public profile not found or set to private.');
    }

    const user = await User.findOne({
      username: rawUsername.trim().toLowerCase(),
      isPublic: { $ne: false },
      isBlocked: { $ne: true },
      role: { $in: ['student', 'alumni'] },
    })
      .select(PUBLIC_PROFILE_FIELDS)
      .populate('collegeId', 'name location')
      .lean();

    if (!user) {
      res.status(404);
      throw new Error('Public profile not found or set to private.');
    }
    res.json(user);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get user profile by ID (Public Portfolio)
 * @route   GET /api/users/:id
 * @access  Public
 */
export const getPublicProfileById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(404);
      throw new Error('Public profile not found.');
    }

    const user = await User.findOne({
      _id: req.params.id,
      isPublic: { $ne: false },
      isBlocked: { $ne: true },
      role: { $in: ['student', 'alumni'] },
    })
      .select(PUBLIC_PROFILE_FIELDS)
      .populate('collegeId', 'name location')
      .lean();

    if (!user) {
      res.status(404);
      throw new Error('Public profile not found or set to private.');
    }
    res.json(user);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Rate an alumni mentor and provide a testimonial (Student only)
 * @route   POST /api/users/:id/rate
 * @access  Private/student
 */
export const rateMentor = async (req, res, next) => {
  try {
    if (req.user.role !== 'student') {
      res.status(403);
      throw new Error('Only students can rate alumni mentors.');
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400);
      throw new Error('Invalid mentor ID.');
    }

    if (req.params.id === req.user._id.toString()) {
      res.status(400);
      throw new Error('You cannot rate yourself.');
    }

    const numericRating = Number(req.body.rating);
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      res.status(400);
      throw new Error('Rating must be a number between 1 and 5.');
    }

    const cleanFeedback =
      typeof req.body.feedback === 'string'
        ? req.body.feedback.trim().slice(0, 1000)
        : '';

    const alumni = await User.findOne({
      _id: req.params.id,
      role: 'alumni',
      isBlocked: { $ne: true },
    })
      .select('_id')
      .lean();

    if (!alumni) {
      res.status(404);
      throw new Error('Alumni mentor not found.');
    }

    const hasMentorship = await Mentorship.exists({
      student: req.user._id,
      mentor: alumni._id,
      status: { $in: ['accepted', 'completed'] },
    });

    if (!hasMentorship) {
      res.status(403);
      throw new Error(
        'You can only rate an alumni mentor after an accepted mentorship.'
      );
    }

    // Atomically upsert student's rating and testimonial in a single pipeline update
    // to prevent VersionError and duplicate ratings under concurrent requests
    const studentObjectId = new mongoose.Types.ObjectId(req.user._id);
    const now = new Date();
    const newRatingEntry = {
      _id: new mongoose.Types.ObjectId(),
      studentId: studentObjectId,
      rating: numericRating,
      feedback: { $literal: cleanFeedback },
      createdAt: now,
    };

    const filteredRatings = {
      $filter: {
        input: { $ifNull: ['$ratings', []] },
        as: 'r',
        cond: { $ne: ['$$r.studentId', studentObjectId] },
      },
    };

    const filteredTestimonials = {
      $filter: {
        input: { $ifNull: ['$testimonials', []] },
        as: 't',
        cond: { $ne: ['$$t.studentId', studentObjectId] },
      },
    };

    const nextTestimonials =
      numericRating >= 4 && cleanFeedback
        ? {
            $concatArrays: [
              filteredTestimonials,
              [
                {
                  _id: new mongoose.Types.ObjectId(),
                  studentId: studentObjectId,
                  text: { $literal: cleanFeedback },
                  createdAt: now,
                },
              ],
            ],
          }
        : filteredTestimonials;

    await User.updateOne({ _id: alumni._id }, [
      {
        $set: {
          ratings: { $concatArrays: [filteredRatings, [newRatingEntry]] },
          testimonials: nextTestimonials,
        },
      },
    ]);

    res.json({
      message: 'Feedback saved! Thank you for rating your mentor.',
    });
  } catch (error) {
    next(error);
  }
};
