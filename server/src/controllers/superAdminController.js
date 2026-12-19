import mongoose from 'mongoose';
import CollegeRequest from '../models/CollegeRequest.js';
import College from '../models/College.js';
import User from '../models/User.js';
import { sendApprovalNotification } from '../utils/emailService.js';
import { createNotify, createBulkNotify } from '../utils/notification.js';
import { escapeRegex } from '../utils/security.js';

/**
 * @desc    Get all college onboarding requests
 * @route   GET /api/super/requests
 * @access  Private (Super Admin)
 */
export const getCollegeRequests = async (req, res, next) => {
  try {
    const requests = await CollegeRequest.find()
      .populate('requester', 'name email')
      .sort('-createdAt')
      .lean();
    res.json(requests);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Approve a college request atomically
 * @route   PUT /api/super/requests/:id/approve
 * @access  Private (Super Admin)
 */
export const approveCollegeRequest = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400);
      throw new Error('Invalid request ID');
    }

    // Atomic transition from pending -> approved prevents double-approval race conditions
    const request = await CollegeRequest.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      { $set: { status: 'approved' } },
      { new: true }
    ).populate('requester', 'name email');

    if (!request) {
      const existing = await CollegeRequest.findById(req.params.id)
        .select('status')
        .lean();
      if (!existing) {
        res.status(404);
        throw new Error('Request not found');
      }
      res.status(409);
      throw new Error(`Request is already ${existing.status}`);
    }

    const trimmedName = (request.collegeName || '').trim();
    let college;
    try {
      const duplicate = await College.findOne({
        name: new RegExp(`^${escapeRegex(trimmedName)}$`, 'i'),
      })
        .select('_id')
        .lean();

      if (duplicate) {
        await CollegeRequest.findByIdAndUpdate(request._id, {
          $set: { status: 'pending' },
        });
        res.status(409);
        throw new Error(`A college named "${trimmedName}" already exists.`);
      }

      // 1. Create the College (admin will be assigned separately in SuperAdminDashboard)
      college = await College.create({
        name: trimmedName,
        location: request.location || request.address || '',
        address: request.address || '',
        website: request.website || '',
        domain: request.domain || '',
        createdBy: req.user._id,
      });
    } catch (createErr) {
      // Revert status if college creation failed unexpectedly
      if (res.statusCode !== 409) {
        await CollegeRequest.findByIdAndUpdate(request._id, {
          $set: { status: 'pending' },
        }).catch(() => {});
      }
      throw createErr;
    }

    // 2. Safely link and notify requester ONLY if still an unassigned student/alumni
    const requesterDoc = request.requester;
    const requesterId = requesterDoc?._id || null;

    if (requesterId) {
      const linkedRequester = await User.findOneAndUpdate(
        {
          _id: requesterId,
          role: { $in: ['student', 'alumni'] },
          collegeId: null,
        },
        {
          $set: {
            collegeId: college._id,
            pendingCollege: '',
          },
        },
        { new: true }
      )
        .select('_id email')
        .lean();

      if (linkedRequester) {
        if (linkedRequester.email) {
          // Non-blocking email dispatch
          sendApprovalNotification({
            userEmail: linkedRequester.email,
            collegeName: request.collegeName,
          }).catch((err) => {
            console.error('Approval notification email failed:', err.message);
          });
        }

        await createNotify({
          recipient: linkedRequester._id,
          sender: req.user._id,
          type: 'request_accepted',
          message: `Congratulations! ${request.collegeName} has been onboarded and you are now a member.`,
          link: '/profile',
        });
      }
    }

    // 3. Link any other unassigned students/alumni whose pendingCollege matches this college
    if (trimmedName) {
      const pendingCollegeRegex = new RegExp(
        `^\\s*${escapeRegex(trimmedName)}\\s*$`,
        'i'
      );
      const secondaryFilter = {
        role: { $in: ['student', 'alumni'] },
        collegeId: null,
        pendingCollege: pendingCollegeRegex,
        ...(requesterId ? { _id: { $ne: requesterId } } : {}),
      };

      const secondaryUsers = await User.find(secondaryFilter)
        .select('_id')
        .lean();

      if (secondaryUsers.length > 0) {
        await User.updateMany(
          {
            _id: { $in: secondaryUsers.map((u) => u._id) },
            role: { $in: ['student', 'alumni'] },
            collegeId: null,
          },
          {
            $set: {
              collegeId: college._id,
              pendingCollege: '',
            },
          }
        );

        await createBulkNotify(
          secondaryUsers.map((u) => ({
            recipient: u._id,
            sender: req.user._id,
            type: 'request_accepted',
            message: `Congratulations! ${trimmedName} has been onboarded and you are now a member.`,
            link: '/profile',
          }))
        ).catch((err) => {
          console.error(
            'Secondary onboarding notifications failed:',
            err.message
          );
        });
      }
    }

    res.json({ message: 'College approved and created successfully', college });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Reject a college request atomically
 * @route   PUT /api/super/requests/:id/reject
 * @access  Private (Super Admin)
 */
export const rejectCollegeRequest = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400);
      throw new Error('Invalid request ID');
    }

    const cleanReason =
      typeof req.body.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 500)
        : 'Not eligible';

    const request = await CollegeRequest.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      { $set: { status: 'rejected', adminNotes: cleanReason } },
      { new: true }
    );

    if (!request) {
      const existing = await CollegeRequest.findById(req.params.id)
        .select('status')
        .lean();
      if (!existing) {
        res.status(404);
        throw new Error('Request not found');
      }
      res.status(409);
      throw new Error(`Request is already ${existing.status}`);
    }

    // Clear requester's pendingCollege and notify safely if requester still exists
    if (request.requester) {
      const requester = await User.findByIdAndUpdate(
        request.requester,
        { $set: { pendingCollege: '' } },
        { new: true }
      )
        .select('_id')
        .lean();

      if (requester) {
        await createNotify({
          recipient: requester._id,
          sender: req.user._id,
          type: 'request_rejected',
          message: `Your request to onboard ${request.collegeName} was declined.`,
          link: '/profile',
        });
      }
    }

    res.json({ message: 'Request rejected' });
  } catch (error) {
    next(error);
  }
};
