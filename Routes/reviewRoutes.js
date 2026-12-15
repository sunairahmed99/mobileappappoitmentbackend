import express from 'express';
import {
  createReview,
  getDoctorReviews,
  checkEligibility,
} from '../Controllers/reviewController.js';
import { protect, restrictTo } from '../Utils/authMiddleware.js';

const router = express.Router();

// Public route to view reviews
router.get('/doctor/:doctorId', getDoctorReviews);

// Protected patient-only routes to add review & check eligibility
router.use(protect, restrictTo('patient'));
router.post('/', createReview);
router.get('/check-eligibility/:doctorId', checkEligibility);

export default router;
