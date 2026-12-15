import express from 'express';
import { getDoctorProfile, updateDoctorProfile, getAllDoctors, getDoctorSchedule, updateDoctorSchedule, getDoctorSchedulePublic, getDoctorDocuments, updateDoctorDocuments, getDoctorStats } from '../Controllers/doctorController.js';
import { protect, restrictTo } from '../Utils/authMiddleware.js';

const router = express.Router();


router.get('/', getAllDoctors);
router.get('/:id/schedule', getDoctorSchedulePublic);


router.use(protect, restrictTo('doctor'));

router.get('/profile', getDoctorProfile);
router.put('/profile', updateDoctorProfile);
router.get('/stats', getDoctorStats);
router.get('/schedule', getDoctorSchedule);
router.put('/schedule', updateDoctorSchedule);
router.get('/documents', getDoctorDocuments);
router.put('/documents', updateDoctorDocuments);


export default router;
