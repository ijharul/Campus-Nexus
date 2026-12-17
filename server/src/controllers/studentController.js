import User from '../models/User.js';
import Mentorship from '../models/Mentorship.js';
import Referral from '../models/Referral.js';
import ChatRequest from '../models/ChatRequest.js';
import { escapeRegex } from '../utils/security.js';

const SUGGESTED_ALUMNI_FIELDS =
  'name username profilePicture company currentRole skills bio verificationStatus contributionScore';

/**
 * @desc    Get student engagement stats
 * @route   GET /api/student/stats
 */
export const getStudentStats = async (req, res, next) => {
  try {
    const user = req.user;
    const studentId = user._id;

    const [mentorsCount, referralsCount, chatsCount] = await Promise.all([
      Mentorship.countDocuments({
        student: studentId,
        status: { $in: ['accepted', 'completed'] },
      }),
      Referral.countDocuments({ student: studentId }),
      ChatRequest.countDocuments({
        $or: [{ sender: studentId }, { receiver: studentId }],
        status: 'accepted',
      }),
    ]);

    let completion = 0;
    if (user.name) completion += 5;
    if (user.bio) completion += 10;
    if (user.skills?.length > 0) completion += 15;
    if (user.profilePicture) completion += 10;
    if (user.resume) completion += 20;
    if (user.experience?.length > 0) completion += 15;
    if (user.projects?.length > 0) completion += 15;
    if (user.branch) completion += 5;
    if (user.year) completion += 5;

    res.json({
      mentors: mentorsCount,
      referrals: referralsCount,
      chats: chatsCount,
      profileCompletion: completion,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get suggested alumni based on case-insensitive skill match within college
 * @route   GET /api/student/suggested-alumni
 */
export const getSuggestedAlumni = async (req, res, next) => {
  try {
    if (!req.user.collegeId) {
      return res.json([]);
    }

    const baseQuery = {
      collegeId: req.user.collegeId,
      role: 'alumni',
      isBlocked: { $ne: true },
    };

    const skills = Array.isArray(req.user.skills)
      ? req.user.skills
          .filter((s) => typeof s === 'string' && s.trim().length > 0)
          .slice(0, 20)
      : [];

    let alumni = [];
    if (skills.length > 0) {
      const skillRegexes = skills.map(
        (s) => new RegExp(`^${escapeRegex(s.trim())}$`, 'i')
      );
      alumni = await User.find({
        ...baseQuery,
        skills: { $in: skillRegexes },
      })
        .sort({ contributionScore: -1, createdAt: -1 })
        .limit(8)
        .select(SUGGESTED_ALUMNI_FIELDS)
        .lean();
    }

    // Safe fallback when student has no skills or zero skill matches exist
    if (alumni.length === 0) {
      alumni = await User.find(baseQuery)
        .sort({ contributionScore: -1, createdAt: -1 })
        .limit(6)
        .select(SUGGESTED_ALUMNI_FIELDS)
        .lean();
    }

    res.json(alumni);
  } catch (error) {
    next(error);
  }
};
