import express from 'express';
import {
  createPrescription,
  getPrescriptionByAppointment,
  getDoctorPrescriptions,
  getPatientPrescriptions,
} from '../Controllers/prescriptionController.js';
import { protect, restrictTo } from '../Utils/authMiddleware.js';

const router = express.Router();

// Protected routes
router.use(protect);

// Doctor creates/updates prescription
router.post('/', restrictTo('doctor'), createPrescription);

// Get prescriptions by role
router.get('/doctor', restrictTo('doctor'), getDoctorPrescriptions);
router.get('/patient', restrictTo('patient'), getPatientPrescriptions);

// Get prescription by appointment ID (both patient & doctor)
router.get('/appointment/:appointmentId', getPrescriptionByAppointment);

export default router;
