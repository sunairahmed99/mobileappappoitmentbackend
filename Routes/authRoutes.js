import express from 'express';
import { register, verifyEmail, login, forgotPassword, resetPassword, verifyTwoFactor, updateProfile, testEmail, resendVerification, googleLogin, googleSignInConfig } from '../Controllers/authController.js';
import { protect } from '../Utils/authMiddleware.js';
import { rateLimit } from '../Utils/rateLimit.js';

const router = express.Router();

router.post('/register', register);
router.post('/verify-email', verifyEmail);
router.post('/login', login);
router.get('/google/config', googleSignInConfig);
router.post('/google', rateLimit({ limit: 10 }), googleLogin);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/verify-2fa', verifyTwoFactor);
router.post('/test-email', testEmail);
router.post('/resend-verification', resendVerification);
router.put('/profile', protect, updateProfile);

export default router;
