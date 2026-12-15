import express from 'express';
import { createCheckoutSession, createPaymentIntent, paymentConfig, stripeWebhook, verifyPayment } from '../Controllers/paymentController.js';
import { protect, restrictTo } from '../Utils/authMiddleware.js';
import { rateLimit } from '../Utils/rateLimit.js';

const router = express.Router();
router.get('/config', paymentConfig);
router.post('/payment-sheet', protect, restrictTo('patient'), rateLimit({ limit: 10 }), createPaymentIntent);
router.post('/checkout-session', protect, restrictTo('patient'), rateLimit({ limit: 10 }), createCheckoutSession);
router.post('/verify', protect, restrictTo('patient'), rateLimit({ limit: 20 }), verifyPayment);
export { stripeWebhook };
export default router;
