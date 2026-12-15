import express from 'express';
import {
  getAdminDashboard,
  getAllUsers,
  deleteUser,
  verifyDoctor,
  getAllAppointments,
  getDoctorDocuments,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../Controllers/adminController.js';
import { protect, restrictTo } from '../Utils/authMiddleware.js';

const router = express.Router();

// All admin routes require authentication + admin role
router.use(protect, restrictTo('admin'));

router.get('/dashboard', getAdminDashboard);
router.get('/users', getAllUsers);
router.delete('/users/:id', deleteUser);
router.patch('/verify-doctor/:id', verifyDoctor);
router.get('/appointments', getAllAppointments);
router.post('/categories', createCategory);
router.put('/categories/:id', updateCategory);
router.delete('/categories/:id', deleteCategory);
router.get('/users/:id/documents', getDoctorDocuments);

export default router;
