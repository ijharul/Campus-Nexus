import mongoose from 'mongoose';
import Referral from '../models/Referral.js';
import User from '../models/User.js';
import ActivityLog from '../models/ActivityLog.js';
import { createNotify } from '../utils/notification.js';
import {
  escapeRegex,
  isSafeHttpUrl,
  uploadToCloudinary,
} from '../utils/security.js';
import { validateFileSignature } from '../middlewares/uploadMiddleware.js';

const ALLOWED_JOB_TYPES = ['full-time', 'part-time', 'internship', 'contract'];
const PERMITTED_STATUSES = [
  'accepted',
  'rejected',
  'referred',
  'interview',
  'selected',
];
const REFERRAL_TRANSITIONS = {
  pending: ['accepted', 'rejected'],
  accepted: ['referred', 'rejected'],
  referred: ['interview', 'rejected'],
  interview: ['selected', 'rejected'],
};
const MAX_REWARDED_REFERRALS_PER_DAY = 5;
const MAX_REFERRAL_MESSAGE_LENGTH = 1500;

/**
 * @desc    Send a new referral request
 * @route   POST /api/referrals/request
 * @access  Private (Student only)
 */
export const sendReferralRequest = async (req, res, next) => {
  try {
    const { alumniId, company, role, jobType, resume, message } = req.body || {};
    const studentId = req.user._id;

    if (
      typeof alumniId !== 'string' ||
      !mongoose.Types.ObjectId.isValid(alumniId.trim())
    ) {
      res.status(400);
      throw new Error('Invalid alumniId.');
    }
    const normalizedAlumniId = alumniId.trim();

    const trimmedCompany = typeof company === 'string' ? company.trim() : '';
    const trimmedRole = typeof role === 'string' ? role.trim() : '';
    if (!trimmedCompany || !trimmedRole) {
      res.status(400);
      throw new Error('Company and role are required.');
    }

    let normalizedJobType = 'full-time';
    if (jobType !== undefined && jobType !== null && jobType !== '') {
      if (
        typeof jobType !== 'string' ||
        !ALLOWED_JOB_TYPES.includes(jobType.trim())
      ) {
        res.status(400);
        throw new Error(
          `Invalid jobType. Permitted: ${ALLOWED_JOB_TYPES.join(', ')}`
        );
      }
      normalizedJobType = jobType.trim();
    }

    let sanitizedMessage;
    if (message !== undefined && message !== null) {
      if (typeof message !== 'string') {
        res.status(400);
        throw new Error('Message must be a string.');
      }
      const trimmedMessage = message.trim();
      if (trimmedMessage.length > 0) {
        sanitizedMessage = trimmedMessage.slice(0, MAX_REFERRAL_MESSAGE_LENGTH);
      }
    }

    // Validate resume attachment or link before DB lookups / cloud upload
    let resumeUrl = '';
    if (req.file) {
      if (
        req.file.mimetype !== 'application/pdf' ||
        !validateFileSignature(req.file)
      ) {
        res.status(400);
        throw new Error('Invalid resume file. Please upload a valid PDF.');
      }
    } else if (typeof resume === 'string' && resume.trim()) {
      const trimmedResume = resume.trim();
      if (!isSafeHttpUrl(trimmedResume)) {
        res.status(400);
        throw new Error('Resume link must be a valid http or https URL.');
      }
      resumeUrl = trimmedResume;
    } else {
      res.status(400);
      throw new Error('Please provide a resume PDF or link.');
    }

    // Validate the target alumni exists, has alumni role, and is not blocked
    const alumni = await User.findById(normalizedAlumniId)
      .select('_id role isBlocked')
      .lean();
    if (!alumni || alumni.role !== 'alumni' || alumni.isBlocked) {
      res.status(400);
      throw new Error('Target valid alumni was not found.');
    }

    // Prevent identical contextual duplication using escaped regex patterns
    const duplicateRequest = await Referral.findOne({
      student: studentId,
      alumni: normalizedAlumniId,
      company: { $regex: new RegExp(`^${escapeRegex(trimmedCompany)}$`, 'i') },
      role: { $regex: new RegExp(`^${escapeRegex(trimmedRole)}$`, 'i') },
    }).lean();

    if (duplicateRequest) {
      res.status(400);
      throw new Error(
        `A referral request for this exact position already exists with status: ${duplicateRequest.status}`
      );
    }

    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer, {
        resource_type: 'auto',
        folder: 'campus-nexus/referrals',
      });
      resumeUrl = result.secure_url;
    }

    const referralPayload = {
      student: studentId,
      alumni: normalizedAlumniId,
      company: trimmedCompany,
      role: trimmedRole,
      jobType: normalizedJobType,
      resume: resumeUrl,
      history: [{ status: 'pending', timestamp: new Date() }],
    };

    if (sanitizedMessage !== undefined) {
      referralPayload.message = sanitizedMessage;
    }

    const referral = await Referral.create(referralPayload);

    // Reward student (+5 points) capped at 5 rewarded requests per UTC day
    const now = new Date();
    const startOfDay = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    );
    const todaysReferralCount = await ActivityLog.countDocuments({
      user: studentId,
      action: 'referral_request',
      createdAt: { $gte: startOfDay },
    });

    const pointsEarned =
      todaysReferralCount < MAX_REWARDED_REFERRALS_PER_DAY ? 5 : 0;
    if (pointsEarned > 0) {
      await User.findByIdAndUpdate(studentId, {
        $inc: { contributionScore: pointsEarned },
      });
    }

    // Notify Alumni
    await createNotify({
      recipient: normalizedAlumniId,
      sender: studentId,
      type: 'referral',
      message: `${req.user.name} requested a referral for ${trimmedCompany}.`,
      link: '/referrals',
    });

    // Log Activity (non-blocking)
    ActivityLog.create({
      user: studentId,
      action: 'referral_request',
      details: {
        alumniId: normalizedAlumniId,
        company: trimmedCompany,
        role: trimmedRole,
      },
      pointsEarned,
      collegeId: req.user.collegeId || null,
    }).catch(() => {});

    res.status(201).json(referral);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get logged-in Student's active referral requests
 * @route   GET /api/referrals/my-requests
 * @access  Private (Student only)
 */
export const getStudentRequests = async (req, res, next) => {
  try {
    const requests = await Referral.find({ student: req.user._id })
      .populate('alumni', 'name profilePicture company role')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json(requests);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get logged-in Alumni's incoming referral requests
 * @route   GET /api/referrals/incoming
 * @access  Private (Alumni only)
 */
export const getAlumniRequests = async (req, res, next) => {
  try {
    const requests = await Referral.find({ alumni: req.user._id })
      .populate('student', 'name profilePicture bio batch branch year role skills resume')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json(requests);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update Referral Status (Accept / Reject / Referred / Interview / Selected)
 * @route   PUT /api/referrals/:id
 * @access  Private (Alumni only)
 */
export const updateReferralStatus = async (req, res, next) => {
  try {
    const { status } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(404);
      throw new Error('Referral request not found');
    }

    if (typeof status !== 'string' || !PERMITTED_STATUSES.includes(status)) {
      res.status(400);
      throw new Error(
        `Invalid status update. Permitted: ${PERMITTED_STATUSES.join(', ')}`
      );
    }

    const referral = await Referral.findById(req.params.id).lean();
    if (!referral) {
      res.status(404);
      throw new Error('Referral request not found');
    }

    if (referral.alumni.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error(
        'Not authorized to access or modify this specific referral request'
      );
    }

    const previousStatus = referral.status;
    const allowedNext = REFERRAL_TRANSITIONS[previousStatus] || [];
    if (!allowedNext.includes(status)) {
      res.status(400);
      throw new Error(
        `Cannot transition referral request from '${previousStatus}' to '${status}'.`
      );
    }

    // Atomically claim transition with status precondition to prevent race-condition point farming
    const updatedReferral = await Referral.findOneAndUpdate(
      { _id: referral._id, alumni: req.user._id, status: previousStatus },
      {
        $set: { status },
        $push: { history: { status, timestamp: new Date() } },
      },
      { new: true }
    );

    if (!updatedReferral) {
      res.status(409);
      throw new Error(
        'Referral status was already modified. Please refresh and try again.'
      );
    }

    // Gamification & impact stats (atomic increments & conditional badge grants)
    if (status === 'referred') {
      const updatedAlumni = await User.findByIdAndUpdate(
        req.user._id,
        {
          $inc: {
            contributionScore: 20,
            'impactStats.referralsGiven': 1,
          },
        },
        { new: true, select: 'impactStats' }
      ).lean();

      if (
        updatedAlumni &&
        (updatedAlumni.impactStats?.referralsGiven || 0) >= 5
      ) {
        await User.findByIdAndUpdate(req.user._id, {
          $addToSet: { badges: 'Referral Expert' },
        });
      }
    } else if (status === 'interview') {
      await User.findByIdAndUpdate(req.user._id, {
        $inc: { contributionScore: 30 },
      });
    } else if (status === 'selected') {
      const updatedAlumni = await User.findByIdAndUpdate(
        req.user._id,
        {
          $inc: {
            contributionScore: 100,
            'impactStats.successfulPlacements': 1,
          },
        },
        { new: true, select: 'impactStats' }
      ).lean();

      if (
        updatedAlumni &&
        (updatedAlumni.impactStats?.successfulPlacements || 0) >= 3
      ) {
        await User.findByIdAndUpdate(req.user._id, {
          $addToSet: { badges: 'Community Leader' },
        });
      }
    }

    // Notify Student
    await createNotify({
      recipient: referral.student,
      sender: req.user._id,
      type: `request_${status}`,
      message: `Your referral request for ${referral.company} was moved to ${status} by ${req.user.name}.`,
      link: '/referrals',
    });

    // Log Activity (non-blocking)
    ActivityLog.create({
      user: req.user._id,
      action: 'referral_update',
      details: { referralId: referral._id, status, company: referral.company },
      collegeId: req.user.collegeId || null,
    }).catch(() => {});

    res.json(updatedReferral);
  } catch (error) {
    next(error);
  }
};
