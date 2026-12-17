import express from 'express';
import {
  createCollege,
  getColleges,
  getManageColleges,
  getCollegeById,
  updateCollege,
  deleteCollege,
  assignCollegeAdmin,
  createCollegeAdmin,
  getCollegeStats,
} from '../controllers/collegeController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';

const router = express.Router();

// Static routes BEFORE dynamic /:id routes
router.get('/', getColleges);
router.get('/manage', protect, authorize('superAdmin'), getManageColleges);
router.post('/', protect, authorize('superAdmin'), createCollege);

// Nested resource routes
router.get(
  '/:id/stats',
  protect,
  authorize('collegeAdmin', 'superAdmin'),
  getCollegeStats
);
router.put(
  '/:id/assign-admin',
  protect,
  authorize('superAdmin'),
  assignCollegeAdmin
);
router.post(
  '/:id/create-admin',
  protect,
  authorize('superAdmin'),
  createCollegeAdmin
);

// Dynamic single-segment routes
router.get('/:id', protect, getCollegeById);
router.put('/:id', protect, authorize('superAdmin'), updateCollege);
router.delete('/:id', protect, authorize('superAdmin'), deleteCollege);

export default router;
