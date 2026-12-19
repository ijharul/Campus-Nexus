import mongoose from "mongoose";
import Mentorship from "../models/Mentorship.js";
import User from "../models/User.js";
import ActivityLog from "../models/ActivityLog.js";
import { createNotify } from "../utils/notification.js";
import { escapeRegex } from "../utils/security.js";

const MAX_MENTORSHIP_MESSAGE_LENGTH = 1000;
const PERMITTED_STATUSES = ["accepted", "rejected", "completed"];
const ALLOWED_TRANSITIONS = {
  pending: ["accepted", "rejected"],
  accepted: ["completed"],
};

/**
 * @desc    Send a new mentorship request
 * @route   POST /api/mentorship/request
 * @access  Private (Student only)
 */
export const sendMentorshipRequest = async (req, res, next) => {
  try {
    const { mentorId, message } = req.body || {};
    const studentId = req.user._id;

    if (
      typeof mentorId !== "string" ||
      !mongoose.Types.ObjectId.isValid(mentorId.trim())
    ) {
      res.status(400);
      throw new Error("Invalid mentorId.");
    }

    const normalizedMentorId = mentorId.trim();

    // Validate mentor exists, acts as an alumni, and is not blocked
    const mentor = await User.findById(normalizedMentorId)
      .select("_id role isBlocked")
      .lean();
    if (!mentor || mentor.role !== "alumni" || mentor.isBlocked) {
      res.status(400);
      throw new Error("Target valid mentor (alumni) was not found.");
    }

    // Only block duplicate pending or accepted requests
    const existingRequest = await Mentorship.findOne({
      student: studentId,
      mentor: normalizedMentorId,
      status: { $in: ["pending", "accepted"] },
    }).lean();

    if (existingRequest) {
      res.status(400);
      throw new Error(
        `A mentorship request to this alumni already exists with status: ${existingRequest.status}`,
      );
    }

    const requestPayload = {
      student: studentId,
      mentor: normalizedMentorId,
    };

    if (message !== undefined && message !== null) {
      if (typeof message !== "string") {
        res.status(400);
        throw new Error("Message must be a string.");
      }
      const trimmedMessage = message.trim();
      if (trimmedMessage.length > 0) {
        requestPayload.message = trimmedMessage.slice(
          0,
          MAX_MENTORSHIP_MESSAGE_LENGTH,
        );
      }
    }

    const request = await Mentorship.create(requestPayload);

    // Notify Mentor
    await createNotify({
      recipient: normalizedMentorId,
      sender: studentId,
      type: "mentorship",
      message: `${req.user.name} sent you a mentorship request.`,
      link: "/mentorship",
    });

    // Log Activity (non-blocking)
    ActivityLog.create({
      user: studentId,
      action: "mentorship_request",
      details: { mentorId: normalizedMentorId },
      collegeId: req.user.collegeId || null,
    }).catch(() => {});

    res.status(201).json(request);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get logged-in Student's outgoing requests
 * @route   GET /api/mentorship/my-requests
 * @access  Private (Student only)
 */
export const getStudentRequests = async (req, res, next) => {
  try {
    const requests = await Mentorship.find({ student: req.user._id })
      .populate("mentor", "name profilePicture company skills")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json(requests);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get logged-in Mentor's incoming requests
 * @route   GET /api/mentorship/mentor-requests
 * @access  Private (Alumni only)
 */
export const getMentorRequests = async (req, res, next) => {
  try {
    const requests = await Mentorship.find({ mentor: req.user._id })
      .populate("student", "name profilePicture bio batch branch year skills")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json(requests);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get recommended mentors based on skill matching
 * @route   GET /api/mentorship/recommended
 * @access  Private (Student only)
 */
export const getRecommendedMentors = async (req, res, next) => {
  try {
    if (!req.user.collegeId) {
      return res.json([]);
    }

    // Exclude mentors with active pending or accepted requests plus self
    const existingRequests = await Mentorship.find({
      student: req.user._id,
      status: { $in: ["pending", "accepted"] },
    })
      .select("mentor")
      .lean();

    const excludedIds = [
      ...existingRequests.map((r) => r.mentor),
      req.user._id,
    ];

    const studentSkills = Array.isArray(req.user.skills)
      ? req.user.skills
          .filter((s) => typeof s === "string" && s.trim().length > 0)
          .map((s) => s.trim())
      : [];

    if (studentSkills.length === 0) {
      const mentors = await User.find({
        collegeId: req.user.collegeId,
        role: "alumni",
        isBlocked: { $ne: true },
        _id: { $nin: excludedIds },
      })
        .limit(6)
        .select(
          "name profilePicture company currentRole skills bio experience",
        )
        .lean();

      return res.json(mentors);
    }

    const skillRegexes = studentSkills.map(
      (s) => new RegExp(`^${escapeRegex(s)}$`, "i"),
    );

    // Find alumni with matching skills (case-insensitive)
    const mentors = await User.find({
      collegeId: req.user.collegeId,
      role: "alumni",
      isBlocked: { $ne: true },
      skills: { $in: skillRegexes },
      _id: { $nin: excludedIds },
    })
      .limit(8)
      .select("name profilePicture company currentRole skills bio experience")
      .lean();

    // If not enough mentors found, add some general alumni
    if (mentors.length < 4) {
      const additionalMentors = await User.find({
        collegeId: req.user.collegeId,
        role: "alumni",
        isBlocked: { $ne: true },
        _id: { $nin: [...mentors.map((m) => m._id), ...excludedIds] },
      })
        .limit(4 - mentors.length)
        .select(
          "name profilePicture company currentRole skills bio experience",
        )
        .lean();

      mentors.push(...additionalMentors);
    }

    res.json(mentors);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update mentorship request status
 * @route   PUT /api/mentorship/:id
 * @access  Private (Alumni only)
 */
export const updateMentorshipStatus = async (req, res, next) => {
  try {
    const { status } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(404);
      throw new Error("Mentorship request not found");
    }

    if (typeof status !== "string" || !PERMITTED_STATUSES.includes(status)) {
      res.status(400);
      throw new Error(
        "Invalid status update. Permitted: accepted, rejected, completed.",
      );
    }

    const request = await Mentorship.findById(req.params.id).lean();
    if (!request) {
      res.status(404);
      throw new Error("Mentorship request not found");
    }

    if (request.mentor.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error(
        "Not authorized to access or modify this specific request",
      );
    }

    const previousStatus = request.status;
    const allowedNext = ALLOWED_TRANSITIONS[previousStatus] || [];
    if (!allowedNext.includes(status)) {
      res.status(400);
      throw new Error(
        `Cannot transition mentorship request from '${previousStatus}' to '${status}'.`,
      );
    }

    // Atomically claim transition to prevent duplicate rewards on concurrent requests
    const updatedRequest = await Mentorship.findOneAndUpdate(
      { _id: request._id, mentor: req.user._id, status: previousStatus },
      { $set: { status } },
      { new: true },
    );

    if (!updatedRequest) {
      res.status(409);
      throw new Error(
        "Mentorship request status was already modified. Please refresh and try again.",
      );
    }

    // Award impact stats & milestone badge atomically only on pending -> accepted
    if (previousStatus === "pending" && status === "accepted") {
      const updatedAlumni = await User.findByIdAndUpdate(
        req.user._id,
        { $inc: { "impactStats.studentsHelped": 1 } },
        { new: true, select: "impactStats" },
      ).lean();

      if (
        updatedAlumni &&
        (updatedAlumni.impactStats?.studentsHelped || 0) >= 5
      ) {
        await User.findByIdAndUpdate(req.user._id, {
          $addToSet: { badges: "Top Mentor" },
        });
      }
    }

    // Notify Student
    await createNotify({
      recipient: request.student,
      sender: req.user._id,
      type: `request_${status}`,
      message: `Your mentorship request was ${status} by ${req.user.name}.`,
      link: "/mentorship",
    });

    // Log Activity (non-blocking)
    ActivityLog.create({
      user: req.user._id,
      action: "mentorship_update",
      details: { requestId: request._id, status },
      collegeId: req.user.collegeId || null,
    }).catch(() => {});

    res.json(updatedRequest);
  } catch (error) {
    next(error);
  }
};
