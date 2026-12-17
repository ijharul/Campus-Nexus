import mongoose from 'mongoose';
import Notice from '../models/Notice.js';
import User from '../models/User.js';
import { createBulkNotify } from '../utils/notification.js';
import { isSafeHttpUrl, parsePagination } from '../utils/security.js';

const VALID_NOTICE_TYPES = ['Webinar', 'Event', 'Announcement', 'Job Alert', 'Opportunity'];

const extractId = (ref) => {
  const raw = ref?._id || ref;
  return raw ? raw.toString() : null;
};

const isValidObjectId = (val) =>
  (typeof val === 'string' || val instanceof mongoose.Types.ObjectId) &&
  mongoose.Types.ObjectId.isValid(val);

/**
 * @desc    Get all notices for the requester's college (or filtered college for superAdmin)
 * @route   GET /api/notices
 * @access  Private
 */
export const getNotices = async (req, res, next) => {
  try {
    const query = {};

    if (req.user.role === 'superAdmin') {
      if (req.query.collegeId !== undefined && req.query.collegeId !== '') {
        if (!isValidObjectId(req.query.collegeId)) {
          res.status(400);
          throw new Error('Invalid collegeId query parameter');
        }
        query.collegeId = req.query.collegeId;
      }
    } else {
      const userCollegeId = extractId(req.user.collegeId);
      if (!userCollegeId) {
        return res.json([]);
      }
      query.collegeId = userCollegeId;
    }

    const { limit, skip } = parsePagination(req.query, 30, 100);
    const notices = await Notice.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    res.json(notices);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new notice
 * @route   POST /api/notices
 * @access  Private (Alumni, College Admin, Super Admin)
 */
export const createNotice = async (req, res, next) => {
  try {
    const { title, content, type, externalLink, collegeId } = req.body || {};

    if (typeof title !== 'string' || !title.trim()) {
      res.status(400);
      throw new Error('Title is required');
    }
    const trimmedTitle = title.trim();
    if (trimmedTitle.length > 200) {
      res.status(400);
      throw new Error('Title cannot exceed 200 characters');
    }

    if (typeof content !== 'string' || !content.trim()) {
      res.status(400);
      throw new Error('Content is required');
    }
    const trimmedContent = content.trim();
    if (trimmedContent.length > 5000) {
      res.status(400);
      throw new Error('Content cannot exceed 5000 characters');
    }

    let resolvedType = 'Announcement';
    if (type !== undefined && type !== null && type !== '') {
      if (typeof type !== 'string' || !VALID_NOTICE_TYPES.includes(type)) {
        res.status(400);
        throw new Error(`Notice type must be one of: ${VALID_NOTICE_TYPES.join(', ')}`);
      }
      resolvedType = type;
    }

    let trimmedExternalLink = '';
    if (externalLink !== undefined && externalLink !== null) {
      if (typeof externalLink !== 'string') {
        res.status(400);
        throw new Error('External link must be a valid http or https URL.');
      }
      trimmedExternalLink = externalLink.trim();
      if (trimmedExternalLink && !isSafeHttpUrl(trimmedExternalLink)) {
        res.status(400);
        throw new Error('External link must be a valid http or https URL.');
      }
    }

    let targetCollegeId;
    if (req.user.role === 'superAdmin') {
      if (!isValidObjectId(collegeId)) {
        res.status(400);
        throw new Error('A valid collegeId is required to create a notice');
      }
      targetCollegeId = collegeId;
    } else {
      targetCollegeId = extractId(req.user.collegeId);
      if (!targetCollegeId) {
        res.status(400);
        throw new Error('Your account is not associated with a college');
      }
    }

    const notice = await Notice.create({
      title: trimmedTitle,
      content: trimmedContent,
      type: resolvedType,
      externalLink: trimmedExternalLink,
      authorId: req.user._id,
      authorName: req.user.name,
      authorRole: req.user.role,
      collegeId: targetCollegeId,
    });

    res.status(201).json(notice);

    // Notify all active users in the target college (Background bulk insert + room broadcast)
    (async () => {
      try {
        const usersToNotify = await User.find({
          collegeId: targetCollegeId,
          _id: { $ne: req.user._id },
          isBlocked: { $ne: true },
        })
          .select('_id')
          .lean();

        if (usersToNotify.length === 0) return;

        const message = `New notice: ${trimmedTitle}`;
        const notifications = usersToNotify.map((targetUser) => ({
          recipient: targetUser._id,
          sender: req.user._id,
          type: 'system',
          message,
          link: '/notices',
        }));

        const broadcastPayload = {
          type: 'system',
          message,
          link: '/notices',
          sender: {
            _id: req.user._id,
            name: req.user.name,
            profilePicture: req.user.profilePicture || '',
          },
          noticeId: notice._id,
          createdAt: new Date(),
        };

        await createBulkNotify(
          notifications,
          `${targetCollegeId.toString()}_general`,
          broadcastPayload
        );
      } catch (err) {
        console.error('Mass notification failed:', err.message);
      }
    })();
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a notice
 * @route   DELETE /api/notices/:id
 * @access  Private (Author, same-college College Admin, or Super Admin)
 */
export const deleteNotice = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      res.status(404);
      throw new Error('Notice not found');
    }

    const notice = await Notice.findById(req.params.id);
    if (!notice) {
      res.status(404);
      throw new Error('Notice not found');
    }

    const isSuperAdmin = req.user.role === 'superAdmin';
    const isAuthor = extractId(notice.authorId) === req.user._id.toString();
    const userCollegeId = extractId(req.user.collegeId);
    const noticeCollegeId = extractId(notice.collegeId);
    const isSameCollegeAdmin =
      req.user.role === 'collegeAdmin' &&
      Boolean(userCollegeId) &&
      noticeCollegeId === userCollegeId;

    if (!isSuperAdmin && !isAuthor && !isSameCollegeAdmin) {
      res.status(403);
      throw new Error('Not authorized to delete this notice');
    }

    await notice.deleteOne();
    res.json({ message: 'Notice removed' });
  } catch (error) {
    next(error);
  }
};
