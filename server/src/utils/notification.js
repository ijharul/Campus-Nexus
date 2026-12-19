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
 * @desc    Bulk-insert notifications in a single MongoDB round-trip and emit each
 *          persisted notification directly to its recipient's personal Socket.io room.
 * @param   {Array<Object>} notifications - Array of Notification payloads
 * @param   {string|null} [roomId=null] - Deprecated room parameter kept for caller compatibility
 * @param   {Object|null} [socketPayload=null] - Optional metadata (e.g. populated `sender`) merged onto each emitted doc
 */
export const createBulkNotify = async (
  notifications,
  roomId = null,
  socketPayload = null
) => {
  if (!Array.isArray(notifications) || notifications.length === 0) {
    return [];
  }

  void roomId;

  try {
    const inserted = await Notification.insertMany(notifications, { ordered: false });

    const io = safeGetIO();
    if (io) {
      const senderSummary = socketPayload?.sender || null;
      for (const doc of inserted) {
        if (!doc?.recipient) continue;
        const recipientId = doc.recipient.toString();
        const baseDoc =
          typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
        const payload = senderSummary
          ? { ...baseDoc, sender: senderSummary }
          : baseDoc;
        io.to(recipientId).emit(`notification_${recipientId}`, payload);
      }
    }

    return inserted;
  } catch (err) {
    console.error('Bulk notification creation failed:', err.message);
    return [];
  }
};
