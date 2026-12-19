import mongoose from 'mongoose';
import User from '../models/User.js';
import College from '../models/College.js';
import Donation from '../models/Donation.js';
import Report from '../models/Report.js';
import Campaign from '../models/Campaign.js';
import Notice from '../models/Notice.js';
import { disconnectUserSockets } from '../services/socketService.js';
import { createNotify, createBulkNotify } from '../utils/notification.js';
import { isSafeHttpUrl } from '../utils/security.js';

const VALID_REPORT_STATUSES = ['pending', 'resolved', 'dismissed'];
const VALID_NOTICE_TYPES = [
  'Webinar',
  'Event',
  'Announcement',
  'Job Alert',
  'Opportunity',
];

const requireAdminCollegeId = (req, res) => {
  if (!req.user?.collegeId) {
    res.status(400);
    throw new Error('Administrator account is not linked to an institution.');
  }
  return req.user.collegeId;
};

/**
 * @desc    Get dashboard stats for a college
 * @route   GET /api/college-admin/stats
 */
export const getCollegeStats = async (req, res, next) => {
  try {
    const collegeId = req.user.collegeId;
    if (!collegeId) {
      return res.json({
        students: 0,
        alumni: 0,
        totalDonations: 0,
        reportsPending: 0,
        activeCampaignsCount: 0,
      });
    }

    const now = new Date();
    const [
      students,
      alumni,
      totalDonations,
      reportsPending,
      activeCampaignsCount,
    ] = await Promise.all([
      User.countDocuments({
        collegeId,
        role: 'student',
        isBlocked: { $ne: true },
      }),
      User.countDocuments({
        collegeId,
        role: 'alumni',
        isBlocked: { $ne: true },
      }),
      Donation.aggregate([
        { $match: { collegeId: new mongoose.Types.ObjectId(collegeId) } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Report.countDocuments({ collegeId, status: 'pending' }),
      Campaign.countDocuments({
        collegeId,
        isActive: true,
        $or: [
          { endDate: null },
          { endDate: { $exists: false } },
          { endDate: { $gt: now } },
        ],
      }),
    ]);

    res.json({
      students,
      alumni,
      totalDonations: totalDonations[0]?.total || 0,
      reportsPending,
      activeCampaignsCount,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get top alumni (based on experience count & contribution score)
 * @route   GET /api/college-admin/top-alumni
 */
export const getTopAlumni = async (req, res, next) => {
  try {
    if (!req.user.collegeId) return res.json([]);

    const collegeObjectId = new mongoose.Types.ObjectId(req.user.collegeId);
    const alumni = await User.aggregate([
      {
        $match: {
          collegeId: collegeObjectId,
          role: 'alumni',
          isBlocked: { $ne: true },
          $or: [
            { currentRole: { $exists: true, $ne: '' } },
            { company: { $exists: true, $ne: '' } },
          ],
        },
      },
      {
        $addFields: {
          expCount: { $size: { $ifNull: ['$experience', []] } },
        },
      },
      { $sort: { expCount: -1, contributionScore: -1 } },
      { $limit: 10 },
      {
        $project: {
          name: 1,
          email: 1,
          currentRole: 1,
          company: 1,
          profilePicture: 1,
          experience: 1,
          contributionScore: 1,
          expCount: 1,
        },
      },
    ]);

    res.json(alumni);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get active students (with internships/experience)
 * @route   GET /api/college-admin/active-students
 */
export const getActiveStudents = async (req, res, next) => {
  try {
    if (!req.user.collegeId) return res.json([]);
    const students = await User.find({
      collegeId: req.user.collegeId,
      role: 'student',
      isBlocked: { $ne: true },
      experience: { $exists: true, $not: { $size: 0 } },
    })
      .limit(10)
      .select('name email branch year profilePicture experience')
      .lean();

    res.json(students);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all reports for the college
 * @route   GET /api/college-admin/reports
 */
export const getReports = async (req, res, next) => {
  try {
    if (!req.user.collegeId) return res.json([]);
    const reports = await Report.find({ collegeId: req.user.collegeId })
      .populate('reporterId', 'name email')
      .populate('targetId', 'name email role')
      .sort({ createdAt: -1 })
      .lean();
    res.json(reports);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update report status
 * @route   PUT /api/college-admin/reports/:id
 */
export const updateReportStatus = async (req, res, next) => {
  try {
    const adminCollegeId = requireAdminCollegeId(req, res);

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400);
      throw new Error('Invalid report ID.');
    }

    const { status, adminNote, blockUser } = req.body;

    if (status !== undefined && !VALID_REPORT_STATUSES.includes(status)) {
      res.status(400);
      throw new Error(
        `Invalid report status. Allowed values: ${VALID_REPORT_STATUSES.join(', ')}.`
      );
    }

    const report = await Report.findById(req.params.id);
    if (!report) {
      res.status(404);
      throw new Error('Report not found');
    }

    if (
      !report.collegeId ||
      report.collegeId.toString() !== adminCollegeId.toString()
    ) {
      res.status(403);
      throw new Error('Unauthorized to manage reports for another institution.');
    }

    if (status !== undefined) {
      report.status = status;
    }
    if (typeof adminNote === 'string') {
      report.adminNote = adminNote.trim().slice(0, 1000);
    }

    // If requested to block the user as part of resolution, strictly validate role & college match first
    if (blockUser && report.status === 'resolved') {
      const targetUser = await User.findById(report.targetId).select(
        '_id role collegeId isBlocked isOnline'
      );
      if (
        !targetUser ||
        !['student', 'alumni'].includes(targetUser.role) ||
        !targetUser.collegeId ||
        targetUser.collegeId.toString() !== adminCollegeId.toString()
      ) {
        res.status(403);
        throw new Error(
          'Cannot block this user: target must be a student or alumni in your institution.'
        );
      }
      targetUser.isBlocked = true;
      targetUser.isOnline = false;
      await targetUser.save();
      try {
        await disconnectUserSockets(targetUser._id);
      } catch (socketErr) {
        console.error(
          'Failed to disconnect blocked user sockets:',
          socketErr.message
        );
      }
    }

    await report.save();
    res.json(report);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get campaigns scoped to user's college
 * @route   GET /api/college-admin/campaigns
 */
export const getCampaigns = async (req, res, next) => {
  try {
    if (!req.user.collegeId) return res.json([]);

    const query = { collegeId: req.user.collegeId };
    // Non-admins (alumni/students) may only view active, non-expired campaigns
    if (!['collegeAdmin', 'superAdmin'].includes(req.user.role)) {
      const now = new Date();
      query.isActive = true;
      query.$or = [
        { endDate: null },
        { endDate: { $exists: false } },
        { endDate: { $gt: now } },
      ];
    }

    const campaigns = await Campaign.find(query)
      .sort({ createdAt: -1 })
      .lean();
    res.json(campaigns);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a fundraising campaign & bulk-notify college alumni
 * @route   POST /api/college-admin/campaigns
 */
export const createCampaign = async (req, res, next) => {
  try {
    const collegeId = requireAdminCollegeId(req, res);
    const { title, description, goalAmount, endDate } = req.body;

    if (typeof title !== 'string' || !title.trim()) {
      res.status(400);
      throw new Error('Campaign title is required.');
    }
    if (typeof description !== 'string' || !description.trim()) {
      res.status(400);
      throw new Error('Campaign description is required.');
    }

    const parsedGoal = Number(goalAmount);
    if (!Number.isFinite(parsedGoal) || parsedGoal < 1) {
      res.status(400);
      throw new Error('Goal amount must be at least 1.');
    }

    let parsedEndDate;
    if (endDate !== undefined && endDate !== null && endDate !== '') {
      if (
        typeof endDate !== 'string' &&
        typeof endDate !== 'number' &&
        !(endDate instanceof Date)
      ) {
        res.status(400);
        throw new Error('Invalid campaign endDate.');
      }
      if (
        typeof endDate === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(endDate.trim())
      ) {
        parsedEndDate = new Date(`${endDate.trim()}T23:59:59.999Z`);
      } else {
        parsedEndDate = new Date(endDate);
      }
      if (Number.isNaN(parsedEndDate.getTime())) {
        res.status(400);
        throw new Error('Invalid campaign endDate.');
      }
      if (parsedEndDate <= new Date()) {
        res.status(400);
        throw new Error('Campaign endDate must be in the future.');
      }
    }

    const trimmedTitle = title.trim();
    const campaign = await Campaign.create({
      title: trimmedTitle,
      description: description.trim(),
      goalAmount: parsedGoal,
      endDate: parsedEndDate,
      collegeId,
    });

    // Bulk-notify all active alumni in the college in a single MongoDB insertMany round-trip
    const [alumni, college] = await Promise.all([
      User.find({
        collegeId,
        role: 'alumni',
        isBlocked: { $ne: true },
      })
        .select('_id')
        .lean(),
      College.findById(collegeId).select('name').lean(),
    ]);

    if (alumni.length > 0) {
      const notifications = alumni.map((a) => ({
        recipient: a._id,
        sender: req.user._id,
        type: 'donation',
        message: `New Giving Opportunity: "${trimmedTitle}". Support ${college?.name || 'your campus'} today!`,
        link: '/alumni/donations',
      }));
      await createBulkNotify(notifications);
    }

    res.status(201).json(campaign);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Manage Notices
 */
export const getNotices = async (req, res, next) => {
  try {
    if (!req.user.collegeId) return res.json([]);
    const notices = await Notice.find({ collegeId: req.user.collegeId })
      .sort({ createdAt: -1 })
      .lean();
    res.json(notices);
  } catch (error) {
    next(error);
  }
};

export const createNotice = async (req, res, next) => {
  try {
    const collegeId = requireAdminCollegeId(req, res);
    const { title, content, type, externalLink } = req.body;

    if (typeof title !== 'string' || !title.trim()) {
      res.status(400);
      throw new Error('Notice title is required.');
    }
    if (typeof content !== 'string' || !content.trim()) {
      res.status(400);
      throw new Error('Notice content is required.');
    }

    const resolvedType =
      type === undefined || type === '' ? 'Announcement' : type;
    if (
      typeof resolvedType !== 'string' ||
      !VALID_NOTICE_TYPES.includes(resolvedType)
    ) {
      res.status(400);
      throw new Error(
        `Invalid notice type. Allowed values: ${VALID_NOTICE_TYPES.join(', ')}.`
      );
    }

    const trimmedLink =
      typeof externalLink === 'string' ? externalLink.trim() : '';
    if (trimmedLink && !isSafeHttpUrl(trimmedLink)) {
      res.status(400);
      throw new Error('External link must be a valid http:// or https:// URL.');
    }

    const notice = await Notice.create({
      title: title.trim(),
      content: content.trim(),
      type: resolvedType,
      externalLink: trimmedLink,
      authorId: req.user._id,
      authorName: req.user.name,
      authorRole: req.user.role,
      collegeId,
    });
    res.status(201).json(notice);
  } catch (error) {
    next(error);
  }
};

export const deleteNotice = async (req, res, next) => {
  try {
    const collegeId = requireAdminCollegeId(req, res);

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400);
      throw new Error('Invalid notice ID.');
    }

    const notice = await Notice.findById(req.params.id);
    if (!notice) {
      res.status(404);
      throw new Error('Notice not found');
    }
    if (
      !notice.collegeId ||
      notice.collegeId.toString() !== collegeId.toString()
    ) {
      res.status(403);
      throw new Error('Unauthorized to delete notices from another institution.');
    }

    await notice.deleteOne();
    res.json({ message: 'Notice removed successfully' });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a moderation report (same-college members only)
 * @route   POST /api/college-admin/reports
 */
export const createReport = async (req, res, next) => {
  try {
    const { targetId, reason } = req.body;

    if (!req.user.collegeId) {
      res.status(400);
      throw new Error('You must belong to an institution to submit a report.');
    }

    if (
      typeof targetId !== 'string' ||
      !mongoose.Types.ObjectId.isValid(targetId)
    ) {
      res.status(400);
      throw new Error('A valid targetId is required.');
    }

    if (typeof reason !== 'string' || !reason.trim()) {
      res.status(400);
      throw new Error('Please provide a reason for reporting.');
    }

    if (targetId === req.user._id.toString()) {
      res.status(400);
      throw new Error('You cannot report yourself.');
    }

    const targetUser = await User.findById(targetId)
      .select('_id role collegeId')
      .lean();
    if (!targetUser) {
      res.status(404);
      throw new Error('Target user not found');
    }

    if (targetUser.role === 'superAdmin') {
      res.status(403);
      throw new Error('Cannot report a platform administrator.');
    }

    if (
      !targetUser.collegeId ||
      targetUser.collegeId.toString() !== req.user.collegeId.toString()
    ) {
      res.status(403);
      throw new Error('You can only report users from your own institution.');
    }

    const report = await Report.create({
      reporterId: req.user._id,
      targetId: targetUser._id,
      reason: reason.trim().slice(0, 1000),
      collegeId: req.user.collegeId,
    });
    res.status(201).json(report);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all donations for the college pipeline
 * @route   GET /api/college-admin/donations
 */
export const getDonations = async (req, res, next) => {
  try {
    if (!req.user.collegeId) return res.json([]);
    const donations = await Donation.find({ collegeId: req.user.collegeId })
      .populate('donorId', 'name email profilePicture')
      .populate('campaignId', 'title')
      .sort({ createdAt: -1 })
      .lean();

    res.json(donations);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all users pending verification within the college
 * @route   GET /api/college-admin/verifications/pending
 */
export const getPendingVerifications = async (req, res, next) => {
  try {
    const { collegeId } = req.user;
    if (!collegeId) return res.json([]);

    const users = await User.find({
      collegeId,
      role: { $in: ['student', 'alumni'] },
      verificationStatus: 'pending',
    })
      .select(
        'name email role branch year batch company currentRole verificationDetails createdAt'
      )
      .lean();

    res.json(users);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Approve/Reject Verification Request
 * @route   PUT /api/college-admin/verifications/:userId
 */
export const handleVerification = async (req, res, next) => {
  try {
    const adminCollegeId = requireAdminCollegeId(req, res);
    const { status, adminNote } = req.body;
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      res.status(400);
      throw new Error('Invalid user ID.');
    }

    if (!['verified', 'rejected'].includes(status)) {
      res.status(400);
      throw new Error('Invalid verification status selection.');
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404);
      throw new Error('User not found.');
    }

    if (
      !user.collegeId ||
      user.collegeId.toString() !== adminCollegeId.toString()
    ) {
      res.status(403);
      throw new Error('Unauthorized to verify users from other institutions.');
    }

    if (!['student', 'alumni'].includes(user.role)) {
      res.status(400);
      throw new Error('Only student and alumni accounts can be verified.');
    }

    const cleanNote =
      typeof adminNote === 'string' ? adminNote.trim().slice(0, 500) : '';

    const statusUpdate = {
      verificationStatus: status,
      isApproved: status === 'verified',
    };

    if (cleanNote) {
      const existingDetails = user.verificationDetails?.toObject
        ? user.verificationDetails.toObject()
        : user.verificationDetails && typeof user.verificationDetails === 'object'
          ? user.verificationDetails
          : {};
      statusUpdate.verificationDetails = {
        ...existingDetails,
        adminNote: cleanNote,
      };
    }

    // Prevent score farming (verified -> rejected -> verified) & concurrent double-awarding:
    // gate +25 & badge atomically on the user not already holding the verification badge.
    let updatedUser = null;
    if (status === 'verified') {
      const badgeType =
        user.role === 'alumni' ? 'Verified Alumni' : 'Verified Student';
      const currentBadges = Array.isArray(user.badges) ? user.badges : [];
      if (!currentBadges.includes(badgeType)) {
        updatedUser = await User.findOneAndUpdate(
          { _id: user._id, badges: { $ne: badgeType } },
          {
            $set: statusUpdate,
            $addToSet: { badges: badgeType },
            $inc: { contributionScore: 25 },
          },
          { new: true }
        );
      }
    }

    if (!updatedUser) {
      updatedUser = await User.findByIdAndUpdate(
        user._id,
        { $set: statusUpdate },
        { new: true }
      );
    }

    if (!updatedUser) {
      res.status(404);
      throw new Error('User not found.');
    }

    await createNotify({
      recipient: user._id,
      sender: req.user._id,
      type: status === 'verified' ? 'request_verified' : 'request_rejected',
      message: `Institutional verification request: ${status.toUpperCase()}.${cleanNote ? ` ${cleanNote}` : ''}`,
      link: '/profile',
    });

    res.json({
      message: `User moved to ${status} state successfully.`,
      userId,
      status,
      isApproved: updatedUser.isApproved,
      verificationStatus: updatedUser.verificationStatus,
      badges: updatedUser.badges,
      contributionScore: updatedUser.contributionScore,
    });
  } catch (error) {
    next(error);
  }
};
