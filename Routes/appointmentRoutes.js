import express from 'express';
import {
  bookAppointment,
  getMyAppointments,
  cancelAppointment,
  uploadReport,
  removeReport,
  rescheduleAppointment,
  getDoctorAppointments,
} from '../Controllers/appointmentController.js';
import { protect, restrictTo } from '../Utils/authMiddleware.js';

const router = express.Router();

router.use(protect);

// IMPORTANT: /doctor route must come BEFORE /:id routes
// Controller already filters by req.user._id, so no restrictTo needed
router.get('/doctor', getDoctorAppointments);

// Patient routes
router.post('/', restrictTo('patient'), bookAppointment);
router.get('/', restrictTo('patient'), getMyAppointments);
router.patch('/:id/cancel', restrictTo('patient'), cancelAppointment);
router.patch('/:id/report', restrictTo('patient'), uploadReport);
router.patch('/:id/report/remove', restrictTo('patient'), removeReport);
router.patch('/:id/reschedule', restrictTo('patient'), rescheduleAppointment);

export default router;
