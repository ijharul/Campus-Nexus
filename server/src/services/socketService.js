import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Message from '../models/Message.js';
import ChatRequest from '../models/ChatRequest.js';
import Mentorship from '../models/Mentorship.js';
import ActivityLog from '../models/ActivityLog.js';
import { createNotify } from '../utils/notification.js';
import { isAuthorizedForGroupRoom } from '../utils/security.js';
import { isOriginAllowed } from '../config/env.js';

let io;
const userSocketMap = new Map(); // userId -> Set<socketId>
const userCollegeMap = new Map(); // userId -> collegeId | null

const MAX_MESSAGE_LENGTH = 4000;

const extractCollegeId = (collegeRef) => {
  const raw = collegeRef?._id || collegeRef;
  return raw ? raw.toString() : null;
};

export const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'), false);
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // Handshake Authentication Middleware
  io.use(async (socket, next) => {
    try {
      let token = socket.handshake.auth?.token;
      if (!token && typeof socket.handshake.headers?.authorization === 'string') {
        const authHeader = socket.handshake.headers.authorization;
        if (authHeader.startsWith('Bearer ')) {
          token = authHeader.slice(7).trim();
        }
      }

      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }

      if (user.isBlocked) {
        return next(
          new Error('Authentication error: Account suspended. Please contact your administrator.')
        );
      }

      if (
        user.passwordChangedAt &&
        decoded.iat &&
        decoded.iat * 1000 < user.passwordChangedAt.getTime() - 1000
      ) {
        return next(
          new Error('Authentication error: Session expired after password change.')
        );
      }

      socket.user = user;
      return next();
    } catch {
      return next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.user._id.toString();
    const collegeId = extractCollegeId(socket.user.collegeId);

    // Multi-tab safe presence tracking
    let sockets = userSocketMap.get(userId);
    const wasOffline = !sockets || sockets.size === 0;
    if (!sockets) {
      sockets = new Set();
      userSocketMap.set(userId, sockets);
    }
    sockets.add(socket.id);
    userCollegeMap.set(userId, collegeId);

    // Auto-join authorized rooms
    socket.join(userId);
    socket.join('global_community');

    if (collegeId) {
      socket.join(`${collegeId}_general`);
      if (['alumni', 'collegeAdmin'].includes(socket.user.role)) {
        socket.join(`${collegeId}_alumni`);
      }
      if (['student', 'collegeAdmin'].includes(socket.user.role)) {
        socket.join(`${collegeId}_students`);
      }
    }

    if (wasOffline) {
      try {
        await User.findByIdAndUpdate(userId, { isOnline: true });
      } catch (err) {
        console.error('Failed to mark user online:', err.message);
      }

      if (collegeId) {
        io.to(`${collegeId}_general`).emit('onlineStatus', {
          userId,
          status: true,
        });
      }
    }

    // Join Room (strictly validated against user role & college)
    socket.on('joinRoom', (roomId) => {
      if (!isAuthorizedForGroupRoom(socket.user, roomId)) {
        socket.emit('socketError', {
          message: 'Not authorized to join this room',
        });
        return;
      }
      socket.join(roomId.trim());
    });

    // Leave Room (cannot leave personal notification room)
    socket.on('leaveRoom', (roomId) => {
      if (typeof roomId !== 'string') return;
      const trimmedRoom = roomId.trim();
      if (!trimmedRoom || trimmedRoom === userId) return;
      socket.leave(trimmedRoom);
    });

    // Send Message (Group or Authorized 1-to-1 DM)
    socket.on('sendMessage', async (data) => {
      try {
        if (!data || typeof data !== 'object') {
          socket.emit('socketError', { message: 'Invalid message payload' });
          return;
        }

        const { receiverId, groupId, content } = data;

        if (typeof content !== 'string') {
          socket.emit('socketError', { message: 'Message content must be a string' });
          return;
        }

        const trimmedContent = content.trim();
        if (!trimmedContent || trimmedContent.length > MAX_MESSAGE_LENGTH) {
          socket.emit('socketError', {
            message: `Message content must be between 1 and ${MAX_MESSAGE_LENGTH} characters`,
          });
          return;
        }

        if (groupId) {
          if (!isAuthorizedForGroupRoom(socket.user, groupId)) {
            socket.emit('socketError', {
              message: 'Not authorized to send messages to this room',
            });
            return;
          }

          const normalizedGroupId = groupId.trim();
          const newMessage = await Message.create({
            sender: userId,
            receiver: null,
            groupId: normalizedGroupId,
            content: trimmedContent,
          });

          const populatedMessage = await Message.findById(newMessage._id).populate(
            'sender',
            'name profilePicture'
          );

          io.to(normalizedGroupId).emit('receiveMessage', populatedMessage);

          ActivityLog.create({
            user: userId,
            action: 'chat_message',
            details: { groupId: normalizedGroupId, receiverId: null },
            collegeId: collegeId || null,
          }).catch(() => {});
          return;
        }

        if (receiverId) {
          const normalizedReceiverId = receiverId.toString();
          if (
            !mongoose.Types.ObjectId.isValid(normalizedReceiverId) ||
            normalizedReceiverId === userId
          ) {
            socket.emit('socketError', { message: 'Invalid message recipient' });
            return;
          }

          const receiver = await User.findById(normalizedReceiverId).select(
            '_id role collegeId isBlocked'
          );

          if (!receiver || receiver.isBlocked) {
            socket.emit('socketError', { message: 'Recipient is unavailable' });
            return;
          }

          const receiverCollegeId = extractCollegeId(receiver.collegeId);
          const isSameCollegeAdmin = Boolean(
            collegeId &&
              receiverCollegeId &&
              collegeId === receiverCollegeId &&
              (socket.user.role === 'collegeAdmin' || receiver.role === 'collegeAdmin')
          );

          if (!isSameCollegeAdmin) {
            const [acceptedChat, acceptedMentorship] = await Promise.all([
              ChatRequest.exists({
                status: 'accepted',
                $or: [
                  { sender: userId, receiver: receiver._id },
                  { sender: receiver._id, receiver: userId },
                ],
              }),
              Mentorship.exists({
                status: 'accepted',
                $or: [
                  { student: userId, mentor: receiver._id },
                  { student: receiver._id, mentor: userId },
                ],
              }),
            ]);

            if (!acceptedChat && !acceptedMentorship) {
              socket.emit('socketError', {
                message:
                  'You need an accepted chat request or mentorship connection to message this user',
              });
              return;
            }
          }

          const newMessage = await Message.create({
            sender: userId,
            receiver: receiver._id,
            groupId: null,
            content: trimmedContent,
          });

          const populatedMessage = await Message.findById(newMessage._id).populate(
            'sender',
            'name profilePicture'
          );

          // Multi-tab safe delivery to both receiver and sender personal rooms
          io.to(normalizedReceiverId).to(userId).emit('receiveMessage', populatedMessage);

          await createNotify({
            recipient: receiver._id,
            sender: userId,
            type: 'message',
            message: `New message from ${socket.user.name}`,
            link: '/chat',
          });

          ActivityLog.create({
            user: userId,
            action: 'chat_message',
            details: { groupId: null, receiverId: normalizedReceiverId },
            collegeId: collegeId || null,
          }).catch(() => {});
          return;
        }

        socket.emit('socketError', {
          message: 'Either groupId or receiverId is required',
        });
      } catch (err) {
        console.error('Error sending message:', err.message);
        socket.emit('socketError', { message: 'Failed to send message' });
      }
    });

    socket.on('disconnect', async () => {
      const activeSockets = userSocketMap.get(userId);
      if (activeSockets) {
        activeSockets.delete(socket.id);
      }

      if (!activeSockets || activeSockets.size === 0) {
        userSocketMap.delete(userId);
        userCollegeMap.delete(userId);

        try {
          await User.findByIdAndUpdate(userId, {
            isOnline: false,
            lastSeen: new Date(),
          });
        } catch (err) {
          console.error('Failed to mark user offline:', err.message);
        }

        if (collegeId) {
          io.to(`${collegeId}_general`).emit('onlineStatus', {
            userId,
            status: false,
          });
        }
      }
    });
  });

  return io;
};

export const getOnlineUserIdsForCollege = (collegeId) => {
  if (!collegeId) return [];
  const targetCollegeId = collegeId.toString();
  const onlineUserIds = [];

  for (const [uid, sockets] of userSocketMap.entries()) {
    if (sockets && sockets.size > 0 && userCollegeMap.get(uid) === targetCollegeId) {
      onlineUserIds.push(uid);
    }
  }

  return onlineUserIds;
};

export const getIO = () => {
  if (!io) throw new Error('Socket.io not initialized');
  return io;
};
