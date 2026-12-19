import express from 'express';
import {
  getUserProfile,
  updateUserProfile,
  getUsers,
  getAllUsers,
  approveAlumni,
  getUserById,
  getAdminUserById,
  toggleBlockUser,
  deleteUser,
  requestVerification,
  updateUsername,
  getPublicProfile,
  getPublicProfileById,
  rateMentor,
} from '../controllers/userController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';
import upload from '../middlewares/uploadMiddleware.js';

const router = express.Router();

// ── Static / Admin routes FIRST ──────────────────────────────────────────────
router.get(
  '/all',
  protect,
  authorize('collegeAdmin', 'superAdmin'),
  getAllUsers
);

// Own profile — MUST be before any dynamic /:id routes
router
  .route('/profile')
  .get(protect, getUserProfile)
  .put(
    protect,
    upload.fields([
      { name: 'avatar', maxCount: 1 },
      { name: 'resume', maxCount: 1 },
      { name: 'file', maxCount: 1 },
    ]),
    updateUserProfile
  );

// Professional Identity & Verification
router.put('/username', protect, updateUsername);
router.post(
  '/verify-request',
  protect,
  authorize('student', 'alumni'),
  requestVerification
);

// Directory (college-scoped by default, ?global=true for cross-college)
router.get('/', protect, getUsers);

// Public Portfolio by username
router.get('/u/:username', getPublicProfile);

// Admin: get single user (placed BEFORE /:id)
router.get(
  '/admin/:id',
  protect,
  authorize('collegeAdmin', 'superAdmin'),
  getAdminUserById
);

// Authenticated profile lookup & mentoring rating
router.get('/:id/profile', protect, getUserById);
router.post('/:id/rate', protect, authorize('student'), rateMentor);

// Approve / reject alumni
router.put(
  '/:id/approve',
  protect,
  authorize('collegeAdmin', 'superAdmin'),
  approveAlumni
);

// Moderation (superAdmin and collegeAdmin)
router.put(
  '/:id/block',
  protect,
  authorize('superAdmin', 'collegeAdmin'),
  toggleBlockUser
);
router.delete(
  '/:id',
  protect,
  authorize('superAdmin', 'collegeAdmin'),
  deleteUser
);

// Public Portfolio by ID — dynamic single-segment route LAST
router.get('/:id', getPublicProfileById);

export default router;
