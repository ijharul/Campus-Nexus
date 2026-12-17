import Notification from '../models/Notification.js';
import { getIO } from '../services/socketService.js';

/**
 * Safely retrieves the Socket.io instance without throwing during tests or CLI scripts.
 */
const safeGetIO = () => {
  try {
    return getIO();
  } catch {
    return null;
  }
};

/**
 * @desc    Create a single notification and emit a real-time event to the recipient
 * @param   {Object} data - { recipient, sender, type, message, link }
 */
export const createNotify = async (data) => {
  try {
    const notification = await Notification.create(data);
    const populated = await Notification.findById(notification._id).populate(
      'sender',
      'name profilePicture'
    );

    const io = safeGetIO();
    if (io && data?.recipient) {
      const recipientId = data.recipient.toString();
      io.to(recipientId).emit(`notification_${recipientId}`, populated);
    }

    return populated;
  } catch (err) {
    console.error('Notification creation failed:', err.message);
    return null;
  }
};

/**
 * @desc    Bulk-insert notifications in a single MongoDB round-trip and emit a single
 *          room-level Socket.io broadcast (avoiding 2N sequential DB queries).
 * @param   {Array<Object>} notifications - Array of Notification payloads
 * @param   {string} [roomId] - Optional Socket.io room ID (e.g. `${collegeId}_general`)
 * @param   {Object} [socketPayload] - Optional payload emitted to `roomId`
 */
export const createBulkNotify = async (notifications, roomId, socketPayload) => {
  if (!Array.isArray(notifications) || notifications.length === 0) {
    return [];
  }

  try {
    const inserted = await Notification.insertMany(notifications, { ordered: false });

    const io = safeGetIO();
    if (io) {
      if (roomId) {
        const broadcastPayload =
          socketPayload ||
          (inserted[0] ? inserted[0].toObject() : notifications[0]);
        io.to(roomId.toString()).emit('notification', broadcastPayload);
      } else {
        for (const doc of inserted) {
          if (doc?.recipient) {
            const recipientId = doc.recipient.toString();
            io.to(recipientId).emit(`notification_${recipientId}`, doc);
          }
        }
      }
    }

    return inserted;
  } catch (err) {
    console.error('Bulk notification creation failed:', err.message);
    return [];
  }
};
