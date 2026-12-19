import mongoose from 'mongoose';
import ChatRequest from '../models/ChatRequest.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import Mentorship from '../models/Mentorship.js';
import ActivityLog from '../models/ActivityLog.js';
import { createNotify } from '../utils/notification.js';
import { getIO } from '../services/socketService.js';
import {
  isAuthorizedForGroupRoom,
  uploadToCloudinary,
  parsePagination,
} from '../utils/security.js';
import { validateFileSignature } from '../middlewares/uploadMiddleware.js';

const MAX_MESSAGE_LENGTH = 4000;
const MAX_REQUEST_MESSAGE_LENGTH = 1000;
const ALLOWED_CHAT_REQUEST_STATUSES = ['accepted', 'rejected'];

const safeGetIO = () => {
  try {
    return getIO();
  } catch {
    return null;
  }
};

const extractId = (ref) => {
  const raw = ref?._id || ref;
  return raw ? raw.toString() : null;
};

/**
 * @desc    Send a chat request (Student -> Alumni / Peer)
 * @route   POST /api/chat/request
 */
export const sendChatRequest = async (req, res, next) => {
  try {
    const { receiverId, message } = req.body || {};
    const senderId = req.user._id;

    if (typeof receiverId !== 'string' || !mongoose.Types.ObjectId.isValid(receiverId.trim())) {
      res.status(400);
      throw new Error('Invalid receiverId.');
    }

    const normalizedReceiverId = receiverId.trim();
    if (normalizedReceiverId === senderId.toString()) {
      res.status(400);
      throw new Error('You cannot send a chat request to yourself.');
    }

    const receiver = await User.findById(normalizedReceiverId)
      .select('_id isBlocked role collegeId isPublic')
      .lean();
    if (!receiver || receiver.isBlocked) {
      res.status(404);
      throw new Error('Target user is unavailable.');
    }

    if (receiver.role === 'superAdmin') {
      res.status(403);
      throw new Error('Cannot send chat requests to this user.');
    }

    const senderCollegeId = extractId(req.user.collegeId);
    const receiverCollegeId = extractId(receiver.collegeId);
    const isSameCollege = Boolean(
      senderCollegeId && receiverCollegeId && senderCollegeId === receiverCollegeId
    );

    if (receiver.role === 'collegeAdmin' && !isSameCollege) {
      res.status(403);
      throw new Error('You can only send chat requests to administrators of your own college.');
    }

    if (receiver.isPublic === false && !isSameCollege) {
      res.status(403);
      throw new Error('This user only accepts chat requests from members of their own college.');
    }

    // Check both directions for existing pending or accepted requests
    const existing = await ChatRequest.findOne({
      status: { $in: ['pending', 'accepted'] },
      $or: [
        { sender: senderId, receiver: normalizedReceiverId },
        { sender: normalizedReceiverId, receiver: senderId },
      ],
    }).lean();

    if (existing) {
      res.status(400);
      throw new Error('A chat request or active connection already exists between you and this user.');
    }

    const requestPayload = {
      sender: senderId,
      receiver: normalizedReceiverId,
    };

    if (message !== undefined && message !== null) {
      if (typeof message !== 'string') {
        res.status(400);
        throw new Error('Message must be a string.');
      }
      const trimmedMessage = message.trim();
      if (trimmedMessage.length > 0) {
        requestPayload.message = trimmedMessage.slice(0, MAX_REQUEST_MESSAGE_LENGTH);
      }
    }

    const request = await ChatRequest.create(requestPayload);

    // Notify receiver
    await createNotify({
      recipient: normalizedReceiverId,
      sender: senderId,
      type: 'message',
      message: `${req.user.name} sent you a chat request.`,
      link: '/chat',
    });

    // Log activity (non-blocking)
    ActivityLog.create({
      user: senderId,
      action: 'chat_message',
      details: { receiverId: normalizedReceiverId },
      collegeId: req.user.collegeId || null,
    }).catch(() => {});

    res.status(201).json(request);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update chat request status (Accept/Reject)
 * @route   PUT /api/chat/request/:id
 */
export const updateChatRequest = async (req, res, next) => {
  try {
    const { status } = req.body || {};
    const requestId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(requestId)) {
      res.status(404);
      throw new Error('Chat request not found');
    }

    if (typeof status !== 'string' || !ALLOWED_CHAT_REQUEST_STATUSES.includes(status)) {
      res.status(400);
      throw new Error('Invalid status. Permitted values: accepted, rejected.');
    }

    const request = await ChatRequest.findOneAndUpdate(
      { _id: requestId, receiver: req.user._id, status: 'pending' },
      { $set: { status } },
      { new: true }
    );

    if (!request) {
      const existing = await ChatRequest.findById(requestId)
        .select('receiver status')
        .lean();

      if (!existing) {
        res.status(404);
        throw new Error('Chat request not found');
      }

      if (existing.receiver.toString() !== req.user._id.toString()) {
        res.status(403);
        throw new Error('Not authorized to update this request');
      }

      res.status(400);
      throw new Error('Only pending chat requests can be updated.');
    }

    // Notify sender
    await createNotify({
      recipient: request.sender,
      sender: req.user._id,
      type: `request_${status}`,
      message: `Your chat request was ${status} by ${req.user.name}.`,
      link: '/chat',
    });

    res.json(request);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all chat requests for the user
 * @route   GET /api/chat/requests
 */
export const getMyRequests = async (req, res, next) => {
  try {
    const requests = await ChatRequest.find({
      $or: [{ sender: req.user._id }, { receiver: req.user._id }],
    })
      .populate('sender', 'name profilePicture role')
      .populate('receiver', 'name profilePicture role')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json(requests);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get message history for 1-to-1 or group
 * @route   GET /api/chat/messages
 */
export const getMessageHistory = async (req, res, next) => {
  try {
    const groupId = typeof req.query.groupId === 'string' ? req.query.groupId.trim() : '';
    const receiverId = typeof req.query.receiverId === 'string' ? req.query.receiverId.trim() : '';

    if (!groupId && !receiverId) {
      res.status(400);
      throw new Error('Either groupId or receiverId is required.');
    }

    const { limit, skip } = parsePagination(req.query, 100, 200);
    const userId = req.user._id;

    let query;
    if (groupId) {
      if (!isAuthorizedForGroupRoom(req.user, groupId)) {
        res.status(403);
        throw new Error('Not authorized to access this chat room.');
      }
      query = { groupId };
    } else {
      if (!mongoose.Types.ObjectId.isValid(receiverId)) {
        res.status(400);
        throw new Error('Invalid receiverId.');
      }
      query = {
        groupId: null,
        $or: [
          { sender: userId, receiver: receiverId },
          { sender: receiverId, receiver: userId },
        ],
      };
    }

    const messages = await Message.find(query)
      .populate('sender', 'name profilePicture')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    messages.reverse();
    res.json(messages);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Upload multimedia for chat
 * @route   POST /api/chat/media
 */
export const uploadMedia = async (req, res, next) => {
  try {
    if (!req.file) {
      res.status(400);
      throw new Error('No file attached.');
    }

    if (!validateFileSignature(req.file)) {
      res.status(400);
      throw new Error('Invalid or unsupported file content.');
    }

    const groupId = typeof req.body?.groupId === 'string' ? req.body.groupId.trim() : '';
    const receiverId = typeof req.body?.receiverId === 'string' ? req.body.receiverId.trim() : '';

    if (!groupId && !receiverId) {
      res.status(400);
      throw new Error('Either groupId or receiverId is required.');
    }

    const senderId = req.user._id;

    if (groupId) {
      if (!isAuthorizedForGroupRoom(req.user, groupId)) {
        res.status(403);
        throw new Error('Not authorized to access this chat room.');
      }
    } else {
      if (!mongoose.Types.ObjectId.isValid(receiverId) || receiverId === senderId.toString()) {
        res.status(400);
        throw new Error('Invalid receiverId.');
      }

      const receiver = await User.findById(receiverId)
        .select('_id role collegeId isBlocked')
        .lean();
      if (!receiver || receiver.isBlocked) {
        res.status(404);
        throw new Error('Target user is unavailable.');
      }

      const senderCollegeId = extractId(req.user.collegeId);
      const receiverCollegeId = extractId(receiver.collegeId);
      const isSameCollegeAdmin = Boolean(
        senderCollegeId &&
          receiverCollegeId &&
          senderCollegeId === receiverCollegeId &&
          (req.user.role === 'collegeAdmin' || receiver.role === 'collegeAdmin')
      );

      if (!isSameCollegeAdmin) {
        const [acceptedChat, acceptedMentorship] = await Promise.all([
          ChatRequest.exists({
            status: 'accepted',
            $or: [
              { sender: senderId, receiver: receiver._id },
              { sender: receiver._id, receiver: senderId },
            ],
          }),
          Mentorship.exists({
            status: 'accepted',
            $or: [
              { student: senderId, mentor: receiver._id },
              { student: receiver._id, mentor: senderId },
            ],
          }),
        ]);

        if (!acceptedChat && !acceptedMentorship) {
          res.status(403);
          throw new Error(
            'You need an accepted chat request or mentorship connection to send media to this user.'
          );
        }
      }
    }

    const isImage =
      typeof req.file.mimetype === 'string' && req.file.mimetype.startsWith('image/');

    const result = await uploadToCloudinary(req.file.buffer, {
      resource_type: isImage ? 'image' : 'auto',
      folder: 'campus-nexus/chat',
    });

    const msg = await Message.create({
      sender: senderId,
      receiver: groupId ? null : receiverId,
      groupId: groupId || null,
      content: String(req.file.originalname || 'Attachment').slice(0, 255),
      mediaUrl: result.secure_url,
      mediaType: isImage ? 'image' : 'document',
    });

    const populatedMsg = await Message.findById(msg._id).populate(
      'sender',
      'name profilePicture'
    );

    const io = safeGetIO();
    if (io) {
      if (groupId) {
        io.to(groupId).emit('receiveMessage', populatedMsg);
      } else {
        io.to(receiverId).to(senderId.toString()).emit('receiveMessage', populatedMsg);
      }
    }

    res.json(populatedMsg);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Edit a message
 * @route   PUT /api/chat/message/:id
 */
export const editMessage = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(404);
      throw new Error('Message not found');
    }

    const msg = await Message.findById(req.params.id);
    if (!msg) {
      res.status(404);
      throw new Error('Message not found');
    }

    if (msg.sender.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error('Not authorized to edit');
    }

    if (msg.isDeleted) {
      res.status(400);
      throw new Error('Cannot edit a deleted message.');
    }

    if (typeof req.body?.content !== 'string') {
      res.status(400);
      throw new Error('Message content must be a non-empty string.');
    }

    const trimmedContent = req.body.content.trim();
    if (!trimmedContent || trimmedContent.length > MAX_MESSAGE_LENGTH) {
      res.status(400);
      throw new Error(
        `Message content must be between 1 and ${MAX_MESSAGE_LENGTH} characters.`
      );
    }

    msg.content = trimmedContent;
    msg.isEdited = true;
    await msg.save();

    const populated = await Message.findById(msg._id).populate(
      'sender',
      'name profilePicture'
    );

    const io = safeGetIO();
    if (io) {
      if (msg.groupId) {
        io.to(msg.groupId).emit('messageEdited', populated);
      } else if (msg.receiver) {
        io.to(msg.sender.toString())
          .to(msg.receiver.toString())
          .emit('messageEdited', populated);
      }
    }

    res.json(populated);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a message
 * @route   DELETE /api/chat/message/:id
 */
export const deleteMessage = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(404);
      throw new Error('Message not found');
    }

    const msg = await Message.findById(req.params.id);
    if (!msg) {
      res.status(404);
      throw new Error('Message not found');
    }

    if (msg.sender.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error('Not authorized to delete');
    }

    msg.isDeleted = true;
    msg.content = 'This message was deleted.';
    msg.mediaUrl = null;
    msg.mediaType = 'none';
    await msg.save();

    const io = safeGetIO();
    if (io) {
      if (msg.groupId) {
        io.to(msg.groupId).emit('messageDeleted', {
          id: msg._id,
          groupId: msg.groupId,
        });
      } else if (msg.receiver) {
        io.to(msg.sender.toString())
          .to(msg.receiver.toString())
          .emit('messageDeleted', {
            id: msg._id,
            receiverId: msg.receiver,
          });
      }
    }

    res.json({ id: msg._id, isDeleted: true });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Toggle Call functionality for a ChatRequest or Mentorship link (Alumni only)
 * @route   PUT /api/chat/request/:id/call
 */
export const toggleCall = async (req, res, next) => {
  try {
    if (req.user.role !== 'alumni') {
      res.status(403);
      throw new Error('Only alumni are authorized to toggle call availability.');
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(404);
      throw new Error('Connection link not found');
    }

    let link = await ChatRequest.findById(req.params.id);
    let isMentorship = false;

    if (!link) {
      link = await Mentorship.findById(req.params.id);
      isMentorship = Boolean(link);
    }

    if (!link) {
      res.status(404);
      throw new Error('Connection link not found');
    }

    const currentUserId = req.user._id.toString();

    if (isMentorship) {
      if (extractId(link.mentor) !== currentUserId) {
        res.status(403);
        throw new Error('Not authorized to toggle call for this connection.');
      }
    } else {
      const participants = [extractId(link.sender), extractId(link.receiver)];
      if (!participants.includes(currentUserId)) {
        res.status(403);
        throw new Error('Not authorized to toggle call for this connection.');
      }
    }

    if (link.status !== 'accepted') {
      res.status(400);
      throw new Error('Calls can only be toggled for accepted connections.');
    }

    link.callEnabled =
      typeof req.body?.callEnabled === 'boolean'
        ? req.body.callEnabled
        : !link.callEnabled;
    await link.save();

    res.json({ callEnabled: link.callEnabled });
  } catch (error) {
    next(error);
  }
};
