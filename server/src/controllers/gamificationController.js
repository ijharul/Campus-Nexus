import User from '../models/User.js';

const isSameUtcCalendarDay = (a, b) =>
  a.getUTCFullYear() === b.getUTCFullYear() &&
  a.getUTCMonth() === b.getUTCMonth() &&
  a.getUTCDate() === b.getUTCDate();

/**
 * @desc    Get top alumni in the user's institution
 * @route   GET /api/gamification/leaderboard/alumni
 * @access  Private
 */
export const getAlumniLeaderboard = async (req, res, next) => {
  try {
    const { collegeId } = req.user;
    if (!collegeId) {
      return res.json([]);
    }

    const leaderboard = await User.find({
      collegeId,
      role: 'alumni',
      isBlocked: { $ne: true },
    })
      .sort({ contributionScore: -1, createdAt: 1 })
      .limit(10)
      .select(
        'name username profilePicture contributionScore badges currentRole company verificationStatus'
      )
      .lean();

    res.json(leaderboard);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get top students in the user's institution
 * @route   GET /api/gamification/leaderboard/students
 * @access  Private
 */
export const getStudentLeaderboard = async (req, res, next) => {
  try {
    const { collegeId } = req.user;
    if (!collegeId) {
      return res.json([]);
    }

    const leaderboard = await User.find({
      collegeId,
      role: 'student',
      isBlocked: { $ne: true },
    })
      .sort({ contributionScore: -1, createdAt: 1 })
      .limit(10)
      .select(
        'name username profilePicture contributionScore badges branch year verificationStatus'
      )
      .lean();

    res.json(leaderboard);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get logged-in user's rank and stats
 * @route   GET /api/gamification/my-stats
 * @access  Private
 */
export const getMyStats = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .select(
        'contributionScore badges verificationStatus aiCallsToday lastUsedAI tokens role collegeId'
      )
      .lean();

    if (!user) {
      res.status(404);
      throw new Error('User not found.');
    }

    const now = new Date();
    const liveAiCallsToday =
      user.lastUsedAI && isSameUtcCalendarDay(new Date(user.lastUsedAI), now)
        ? user.aiCallsToday || 0
        : 0;

    let rank = null;
    if (user.collegeId && ['student', 'alumni'].includes(user.role)) {
      const higherCount = await User.countDocuments({
        collegeId: user.collegeId,
        role: user.role,
        isBlocked: { $ne: true },
        contributionScore: { $gt: user.contributionScore || 0 },
      });
      rank = higherCount + 1;
    }

    res.json({
      _id: user._id,
      contributionScore: user.contributionScore || 0,
      badges: Array.isArray(user.badges) ? user.badges : [],
      verificationStatus: user.verificationStatus || 'none',
      aiCallsToday: liveAiCallsToday,
      tokens: user.tokens ?? 0,
      rank,
    });
  } catch (error) {
    next(error);
  }
};
