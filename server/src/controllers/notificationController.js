import mongoose from 'mongoose';
import Notification from '../models/Notification.js';

/**
 * @desc    Get user notifications (latest 30)
 * @route   GET /api/notifications
 * @access  Private
 */
export const getMyNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .populate('sender', 'name profilePicture')
      .sort('-createdAt')
      .limit(30)
      .lean();

    res.json(notifications);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Mark ALL notifications as read
 * @route   PUT /api/notifications/read
 * @access  Private
 */
export const markAllRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );
    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Mark a single notification as read
 * @route   PUT /api/notifications/:id/read
 * @access  Private
 */
export const markOneRead = async (req, res, next) => {
  try {
    if (
      (typeof req.params.id !== 'string' &&
        !(req.params.id instanceof mongoose.Types.ObjectId)) ||
      !mongoose.Types.ObjectId.isValid(req.params.id)
    ) {
      res.status(400);
      throw new Error('Invalid notification ID');
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { $set: { isRead: true } },
      { new: true }
    ).lean();

    if (!notification) {
      res.status(404);
      throw new Error('Notification not found');
    }

    res.json({ success: true, id: notification._id });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete ALL notifications for current user
 * @route   DELETE /api/notifications
 * @access  Private
 */
export const deleteAllNotifications = async (req, res, next) => {
  try {
    await Notification.deleteMany({ recipient: req.user._id });
    res.json({ message: 'All notifications cleared' });
  } catch (error) {
    next(error);
  }
};
