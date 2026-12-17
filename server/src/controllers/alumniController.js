import User from '../models/User.js';
import Mentorship from '../models/Mentorship.js';
import Referral from '../models/Referral.js';
import { escapeRegex } from '../utils/security.js';

const SUGGESTED_STUDENT_FIELDS =
  'name username profilePicture skills branch year bio verificationStatus';

/**
 * @desc    Get alumni impact stats
 * @route   GET /api/alumni/stats
 */
export const getAlumniStats = async (req, res, next) => {
  try {
    const alumniId = req.user._id;

    const [mentorshipsGiven, referralsDone] = await Promise.all([
      Mentorship.countDocuments({
        mentor: alumniId,
        status: { $in: ['accepted', 'completed'] },
      }),
      Referral.countDocuments({
        alumni: alumniId,
        status: { $in: ['referred', 'interview', 'selected'] },
      }),
    ]);

    res.json({
      mentorshipsGiven,
      referralsDone,
      impactStats: req.user.impactStats || {
        studentsHelped: 0,
        referralsGiven: 0,
        successfulPlacements: 0,
      },
      badges: Array.isArray(req.user.badges) ? req.user.badges : [],
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get suggested students based on case-insensitive skill match within college
 * @route   GET /api/alumni/suggested-students
 */
export const getSuggestedStudents = async (req, res, next) => {
  try {
    if (!req.user.collegeId) {
      return res.json([]);
    }

    const baseQuery = {
      collegeId: req.user.collegeId,
      role: 'student',
      isBlocked: { $ne: true },
    };

    const skills = Array.isArray(req.user.skills)
      ? req.user.skills
          .filter((s) => typeof s === 'string' && s.trim().length > 0)
          .slice(0, 20)
      : [];

    let students = [];
    if (skills.length > 0) {
      const skillRegexes = skills.map(
        (s) => new RegExp(`^${escapeRegex(s.trim())}$`, 'i')
      );
      students = await User.find({
        ...baseQuery,
        skills: { $in: skillRegexes },
      })
        .sort({ contributionScore: -1, createdAt: -1 })
        .limit(6)
        .select(SUGGESTED_STUDENT_FIELDS)
        .lean();
    }

    // Safe fallback when alumni has no skills or zero skill matches exist
    if (students.length === 0) {
      students = await User.find(baseQuery)
        .sort({ createdAt: -1 })
        .limit(6)
        .select(SUGGESTED_STUDENT_FIELDS)
        .lean();
    }

    res.json(students);
  } catch (error) {
    next(error);
  }
};
