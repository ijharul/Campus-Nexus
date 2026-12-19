import express from 'express';
import {
  registerUser,
  authUser,
  forgotPassword,
  resetPassword,
  changePassword,
} from '../controllers/authController.js';
import { protect } from '../middlewares/authMiddleware.js';
import {
  authLimiter,
  loginLimiter,
  signupLimiter,
  forgotPasswordLimiter,
} from '../middlewares/securityMiddleware.js';

const router = express.Router();

router.post('/signup', signupLimiter, registerUser);
router.post('/login', loginLimiter, authUser);
router.post('/forgotpassword', forgotPasswordLimiter, forgotPassword);
router.put('/resetpassword/:resettoken', authLimiter, resetPassword);
router.put('/change-password', authLimiter, protect, changePassword);

export default router;
