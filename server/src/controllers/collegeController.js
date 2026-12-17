import mongoose from 'mongoose';
import College from '../models/College.js';
import User from '../models/User.js';
import { createNotify } from '../utils/notification.js';
import {
  escapeRegex,
  isSafeHttpUrl,
  validatePasswordStrength,
} from '../utils/security.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * @desc    Create a college (superAdmin only)
 * @route   POST /api/colleges
 */
export const createCollege = async (req, res, next) => {
  try {
    const {
      name,
      location,
      domain,
      website,
      address,
      logo,
      adminType,
      adminData,
    } = req.body;

    if (typeof name !== 'string' || !name.trim()) {
      res.status(400);
      throw new Error('College name is required.');
    }

    const trimmedName = name.trim();
    const trimmedWebsite = typeof website === 'string' ? website.trim() : '';
    const trimmedLogo = typeof logo === 'string' ? logo.trim() : '';

    if (trimmedWebsite && !isSafeHttpUrl(trimmedWebsite)) {
      res.status(400);
      throw new Error('Website must be a valid http:// or https:// URL.');
    }
    if (trimmedLogo && !isSafeHttpUrl(trimmedLogo)) {
      res.status(400);
      throw new Error('Logo must be a valid http:// or https:// URL.');
    }

    const exists = await College.findOne({
      name: new RegExp(`^${escapeRegex(trimmedName)}$`, 'i'),
    })
      .select('_id')
      .lean();
    if (exists) {
      res.status(400);
      throw new Error('A college with this name already exists.');
    }

    // Pre-validate inline admin inputs BEFORE creating the college
    let preloadedAdmin = null;
    let normalizedAdminEmail = '';

    if (adminType === 'create' && adminData) {
      if (
        typeof adminData.name !== 'string' ||
        !adminData.name.trim() ||
        typeof adminData.email !== 'string' ||
        !EMAIL_REGEX.test(adminData.email.trim().toLowerCase())
      ) {
        res.status(400);
        throw new Error('Valid administrator name and email are required.');
      }

      normalizedAdminEmail = adminData.email.trim().toLowerCase();
      const existingUser = await User.findOne({ email: normalizedAdminEmail });

      if (existingUser) {
        if (existingUser.role === 'superAdmin') {
          res.status(400);
          throw new Error(
            'Cannot demote or assign a Super Admin as a College Admin.'
          );
        }
        preloadedAdmin = existingUser;
      } else {
        const passwordCheck = validatePasswordStrength(adminData.password);
        if (!passwordCheck.valid) {
          res.status(400);
          throw new Error(passwordCheck.message);
        }
      }
    } else if (adminType === 'assign' && adminData?.userId) {
      if (!mongoose.Types.ObjectId.isValid(adminData.userId)) {
        res.status(400);
        throw new Error('Invalid administrator userId.');
      }
      preloadedAdmin = await User.findById(adminData.userId);
      if (!preloadedAdmin) {
        res.status(404);
        throw new Error('Selected administrator user not found.');
      }
      if (preloadedAdmin.role === 'superAdmin') {
        res.status(400);
        throw new Error(
          'Cannot demote or assign a Super Admin as a College Admin.'
        );
      }
    }

    // 1. Create the College
    const college = await College.create({
      name: trimmedName,
      location: typeof location === 'string' ? location.trim() : '',
      domain: typeof domain === 'string' ? domain.trim().toLowerCase() : '',
      website: trimmedWebsite,
      address: typeof address === 'string' ? address.trim() : '',
      logo: trimmedLogo,
      createdBy: req.user._id,
    });

    let assignedAdmin = null;

    // 2. Handle Immediate Admin Assignment with rollback on failure
    try {
      if (adminType === 'create' && adminData) {
        if (preloadedAdmin) {
          assignedAdmin = preloadedAdmin;
        } else {
          assignedAdmin = await User.create({
            name: adminData.name.trim(),
            email: normalizedAdminEmail,
            password: adminData.password,
            role: 'collegeAdmin',
            collegeId: college._id,
            planName: 'none',
            planStatus: 'none',
            paymentStatus: 'none',
          });
        }
      } else if (adminType === 'assign' && preloadedAdmin) {
        assignedAdmin = preloadedAdmin;
      }

      if (assignedAdmin) {
        // Unlink any previous college this user administered
        await College.updateMany(
          { adminId: assignedAdmin._id, _id: { $ne: college._id } },
          { $set: { adminId: null } }
        );

        assignedAdmin.role = 'collegeAdmin';
        assignedAdmin.collegeId = college._id;
        await assignedAdmin.save();

        college.adminId = assignedAdmin._id;
        await college.save();
      }
    } catch (adminErr) {
      // Clean up orphaned college if inline admin setup fails
      await College.findByIdAndDelete(college._id).catch(() => {});
      throw adminErr;
    }

    const populatedCollege = await College.findById(college._id)
      .populate('adminId', 'name email')
      .lean();

    res.status(201).json({
      message: 'College created successfully',
      college: populatedCollege,
      admin: assignedAdmin
        ? { name: assignedAdmin.name, email: assignedAdmin.email }
        : null,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all colleges (public — signup dropdown, no admin PII)
 * @route   GET /api/colleges
 * @access  Public
 */
export const getColleges = async (req, res, next) => {
  try {
    const colleges = await College.find({})
      .sort({ name: 1 })
      .select('_id name location domain')
      .lean();
    res.json(colleges);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all colleges with populated admin details (superAdmin only)
 * @route   GET /api/colleges/manage
 * @access  Private/superAdmin
 */
export const getManageColleges = async (req, res, next) => {
  try {
    const colleges = await College.find({})
      .sort({ name: 1 })
      .select('_id name location domain website address adminId createdAt')
      .populate('adminId', 'name email')
      .lean();
    res.json(colleges);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single college
 * @route   GET /api/colleges/:id
 * @access  Private
 */
export const getCollegeById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400);
      throw new Error('Invalid college ID.');
    }

    const canViewAdmin =
      req.user.role === 'superAdmin' ||
      (req.user.role === 'collegeAdmin' &&
        req.user.collegeId &&
        req.user.collegeId.toString() === req.params.id);

    let query = College.findById(req.params.id);
    if (canViewAdmin) {
      query = query.populate('adminId', 'name email');
    } else {
      query = query.select(
        '_id name logo location domain address website createdAt updatedAt'
      );
    }

    const college = await query.lean();
    if (!college) {
      res.status(404);
      throw new Error('College not found.');
    }
    res.json(college);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update college (superAdmin only, strict field allowlist)
 * @route   PUT /api/colleges/:id
 */
export const updateCollege = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400);
      throw new Error('Invalid college ID.');
    }

    const allowedFields = ['name', 'location', 'domain', 'website', 'address'];
    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        if (typeof req.body[field] !== 'string') {
          res.status(400);
          throw new Error(`Invalid value for ${field}.`);
        }
        updates[field] = req.body[field].trim();
      }
    }

    if (updates.name !== undefined) {
      if (!updates.name) {
        res.status(400);
        throw new Error('College name cannot be empty.');
      }
      const duplicate = await College.findOne({
        _id: { $ne: req.params.id },
        name: new RegExp(`^${escapeRegex(updates.name)}$`, 'i'),
      })
        .select('_id')
        .lean();
      if (duplicate) {
        res.status(400);
        throw new Error('Another college with this name already exists.');
      }
    }

    if (updates.website && !isSafeHttpUrl(updates.website)) {
      res.status(400);
      throw new Error('Website must be a valid http:// or https:// URL.');
    }

    if (updates.domain) {
      updates.domain = updates.domain.toLowerCase();
    }

    const college = await College.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).populate('adminId', 'name email');

    if (!college) {
      res.status(404);
      throw new Error('College not found.');
    }
    res.json(college);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete college (superAdmin only)
 * @route   DELETE /api/colleges/:id
 */
export const deleteCollege = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400);
      throw new Error('Invalid college ID.');
    }

    const college = await College.findById(req.params.id);
    if (!college) {
      res.status(404);
      throw new Error('College not found.');
    }

    // 1. Delete associated admin account ONLY if their role is collegeAdmin (never delete superAdmin)
    if (college.adminId) {
      await User.findOneAndDelete({
        _id: college.adminId,
        role: 'collegeAdmin',
      });
    }

    // 2. Unlink remaining users from this defunct institution
    await User.updateMany(
      { collegeId: college._id },
      { $set: { collegeId: null } }
    );

    await college.deleteOne();
    res.json({ message: `College "${college.name}" deleted successfully.` });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Assign a user as collegeAdmin for a college
 * @route   PUT /api/colleges/:id/assign-admin
 * @body    { userId }
 * @access  Private/superAdmin
 */
export const assignCollegeAdmin = async (req, res, next) => {
  try {
    const { userId } = req.body;
    if (
      !mongoose.Types.ObjectId.isValid(req.params.id) ||
      !mongoose.Types.ObjectId.isValid(userId)
    ) {
      res.status(400);
      throw new Error('Valid college ID and userId are required.');
    }

    const [college, user] = await Promise.all([
      College.findById(req.params.id),
      User.findById(userId),
    ]);

    if (!college) {
      res.status(404);
      throw new Error('College not found.');
    }
    if (!user) {
      res.status(404);
      throw new Error('User not found.');
    }
    if (user.role === 'superAdmin') {
      res.status(400);
      throw new Error(
        'Cannot demote or assign a Super Admin as a College Admin.'
      );
    }

    // Unlink any other college that this user previously administered
    await College.updateMany(
      { adminId: user._id, _id: { $ne: college._id } },
      { $set: { adminId: null } }
    );

    // Demote previous collegeAdmin of this college (never demote a superAdmin)
    if (college.adminId && college.adminId.toString() !== user._id.toString()) {
      await User.findOneAndUpdate(
        { _id: college.adminId, role: 'collegeAdmin' },
        { $set: { role: 'alumni' } }
      );
    }

    // Promote the user
    user.role = 'collegeAdmin';
    user.collegeId = college._id;
    await user.save();

    college.adminId = user._id;
    await college.save();

    await createNotify({
      recipient: user._id,
      sender: req.user._id,
      type: 'request_accepted',
      message: `You have been assigned as the College Admin for ${college.name}.`,
      link: '/admin/college',
    });

    const populatedCollege = await College.findById(college._id)
      .populate('adminId', 'name email')
      .lean();

    res.json({
      message: `${user.name} is now collegeAdmin for ${college.name}.`,
      college: populatedCollege,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a brand-new user as collegeAdmin for a college (superAdmin only)
 * @route   POST /api/colleges/:id/create-admin
 * @body    { name, email, password }
 */
export const createCollegeAdmin = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400);
      throw new Error('Invalid college ID.');
    }

    const { name, email, password } = req.body;
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      typeof email !== 'string' ||
      !email.trim() ||
      typeof password !== 'string'
    ) {
      res.status(400);
      throw new Error('Name, email and password are required.');
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      res.status(400);
      throw new Error('Please provide a valid email address.');
    }
    const passwordCheck = validatePasswordStrength(password);
    if (!passwordCheck.valid) {
      res.status(400);
      throw new Error(passwordCheck.message);
    }

    const college = await College.findById(req.params.id);
    if (!college) {
      res.status(404);
      throw new Error('College not found.');
    }

    const exists = await User.findOne({ email: normalizedEmail })
      .select('_id')
      .lean();
    if (exists) {
      res.status(400);
      throw new Error('A user with this email already exists.');
    }

    const newAdmin = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: 'collegeAdmin',
      collegeId: college._id,
      planName: 'none',
      planStatus: 'none',
      paymentStatus: 'none',
    });

    // Demote old collegeAdmin safely (never demote a superAdmin)
    if (
      college.adminId &&
      college.adminId.toString() !== newAdmin._id.toString()
    ) {
      await User.findOneAndUpdate(
        { _id: college.adminId, role: 'collegeAdmin' },
        { $set: { role: 'alumni' } }
      );
    }

    college.adminId = newAdmin._id;
    await college.save();

    res.status(201).json({
      message: `${newAdmin.name} created as collegeAdmin for ${college.name}.`,
      user: {
        _id: newAdmin._id,
        name: newAdmin.name,
        email: newAdmin.email,
        role: newAdmin.role,
      },
      college: {
        _id: college._id,
        name: college.name,
        adminId: college.adminId,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get stats for a college
 * @route   GET /api/colleges/:id/stats
 * @access  Private/superAdmin or matching collegeAdmin
 */
export const getCollegeStats = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      res.status(400);
      throw new Error('Invalid college ID.');
    }

    if (
      req.user.role !== 'superAdmin' &&
      (!req.user.collegeId || req.user.collegeId.toString() !== id)
    ) {
      res.status(403);
      throw new Error('Unauthorized to view stats for another institution.');
    }

    const [students, alumni, paid] = await Promise.all([
      User.countDocuments({ collegeId: id, role: 'student' }),
      User.countDocuments({ collegeId: id, role: 'alumni' }),
      User.countDocuments({ collegeId: id, planName: { $ne: 'none' } }),
    ]);

    res.json({ students, alumni, paid, total: students + alumni });
  } catch (error) {
    next(error);
  }
};
