import express from 'express';
import {
  analyzeResume,
  generateRoadmap,
  analyzeSkillsGap,
  analyzeCareerSwitch,
} from '../controllers/aiController.js';
import { protect, authorize } from '../middlewares/authMiddleware.js';
import upload from '../middlewares/uploadMiddleware.js';

const router = express.Router();

// Enforce JWT authentication
router.use(protect);

// Student-only Career Assistant endpoints
router.post(
  '/analyze-resume',
  authorize('student'),
  upload.single('resume'),
  analyzeResume
);
router.post('/career-roadmap', authorize('student'), generateRoadmap);
router.post('/skills-gap', authorize('student'), analyzeSkillsGap);

// Alumni-only Career Switcher endpoint
router.post('/career-switch', authorize('alumni'), analyzeCareerSwitch);

export default router;
