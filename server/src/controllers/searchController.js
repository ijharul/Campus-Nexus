import User from '../models/User.js';
import PlacementDrive from '../models/PlacementDrive.js';
import { escapeRegex } from '../utils/security.js';

/**
 * @desc    Scoped Search across Users and Placement Drives
 * @route   GET /api/search
 * @access  Private
 */
export const globalSearch = async (req, res, next) => {
  try {
    const rawQuery = req.query.q;
    if (typeof rawQuery !== 'string') {
      return res.json({ users: [], drives: [] });
    }

    const trimmed = rawQuery.trim();
    if (trimmed.length === 0) {
      return res.json({ users: [], drives: [] });
    }
    if (trimmed.length > 60) {
      res.status(400);
      throw new Error('Search query must be 60 characters or fewer.');
    }

    const regex = new RegExp(escapeRegex(trimmed), 'i');
    const role = req.user.role;
    const collegeId = req.user.collegeId || null;

    const userMatchOr = [
      { name: regex },
      { skills: { $in: [regex] } },
      { company: regex },
      { currentRole: regex },
      { role: regex },
    ];

    // 1. User search: platform-wide non-superAdmin for superAdmin; strictly college-scoped student/alumni for others, never expose email
    let userSearchPromise = Promise.resolve([]);
    if (role === 'superAdmin') {
      userSearchPromise = User.find({
        isBlocked: { $ne: true },
        role: { $in: ['student', 'alumni', 'collegeAdmin'] },
        $or: userMatchOr,
      })
        .select(
          'name username profilePicture role currentRole company branch year collegeId'
        )
        .limit(5)
        .lean();
    } else if (collegeId) {
      userSearchPromise = User.find({
        collegeId,
        isBlocked: { $ne: true },
        role: { $in: ['student', 'alumni'] },
        $or: userMatchOr,
      })
        .select('name username profilePicture role currentRole company branch year')
        .limit(5)
        .lean();
    }

    // 2. Placement Drive search: skip for alumni; all drives for superAdmin; college-scoped for others
    let driveSearchPromise = Promise.resolve([]);
    if (role !== 'alumni') {
      if (role === 'superAdmin') {
        driveSearchPromise = PlacementDrive.find({
          $or: [{ companyName: regex }, { role: regex }],
        })
          .select('companyName role deadline collegeId')
          .limit(5)
          .lean();
      } else if (collegeId) {
        driveSearchPromise = PlacementDrive.find({
          collegeId,
          $or: [{ companyName: regex }, { role: regex }],
        })
          .select('companyName role deadline')
          .limit(5)
          .lean();
      }
    }

    const [users, drives] = await Promise.all([
      userSearchPromise,
      driveSearchPromise,
    ]);

    res.json({
      users: users || [],
      drives: drives || [],
    });
  } catch (error) {
    next(error);
  }
};
