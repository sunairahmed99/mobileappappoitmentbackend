import User from '../Models/userModel.js';
import Appointment from '../Models/appointmentModel.js';
import Review from '../Models/reviewModel.js';
import Category from '../Models/categoryModel.js';
import Document from '../Models/documentModel.js';
import mongoose from 'mongoose';

// @desc    Get admin dashboard stats
// @route   GET /api/admin/dashboard
// @access  Private (admin only)
export const getAdminDashboard = async (req, res) => {
  try {
    const totalPatients = await User.countDocuments({ role: 'patient' });
    const totalDoctors = await User.countDocuments({ role: 'doctor' });
    const totalAppointments = await Appointment.countDocuments();
    const totalReviews = await Review.countDocuments();
    const totalCategories = await Category.countDocuments();
    const verifiedDoctors = await User.countDocuments({ role: 'doctor', verificationStatus: 'verified' });
    const pendingDoctors = await User.countDocuments({ role: 'doctor', verificationStatus: 'pending' });

    // Recent appointments (last 10)
    const recentAppointments = await Appointment.find()
      .populate('patient', 'name email avatar')
      .populate('doctor', 'name speciality avatar')
      .sort({ createdAt: -1 })
      .limit(10);

    // Recent users (last 10)
    const recentUsers = await User.find()
      .select('name email phone role avatar speciality hospital description verificationStatus isVerified createdAt')
      .sort({ createdAt: -1 })
      .limit(10);

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalPatients,
          totalDoctors,
          totalAppointments,
          totalReviews,
          totalCategories,
          verifiedDoctors,
          pendingDoctors,
        },
        recentAppointments,
        recentUsers,
      },
    });
  } catch (err) {
    console.error('GetAdminDashboard Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get all users (admin only)
// @route   GET /api/admin/users
// @access  Private (admin only)
export const getAllUsers = async (req, res) => {
  try {
    const { role } = req.query;
    let filter = {};
    if (role && ['patient', 'doctor', 'admin'].includes(role)) {
      filter.role = role;
    }

    const users = await User.find(filter)
      .select('name email phone role avatar speciality hospital description verificationStatus isVerified createdAt')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      users,
    });
  } catch (err) {
    console.error('GetAllUsers Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get one user's safe profile fields (admin only)
// @route   GET /api/admin/users/:id
// @access  Private (admin only)
export const getUserById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }

    const user = await User.findById(req.params.id)
      .select('name email phone role avatar speciality hospital description verificationStatus isVerified createdAt');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.status(200).json({ success: true, user });
  } catch (err) {
    console.error('GetUserById Error:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to load user profile' });
  }
};

// @desc    Delete a user (admin only)
// @route   DELETE /api/admin/users/:id
// @access  Private (admin only)
export const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    await User.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'User deleted successfully',
    });
  } catch (err) {
    console.error('DeleteUser Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Verify a doctor (admin only)
// @route   PATCH /api/admin/verify-doctor/:id
// @access  Private (admin only)
export const verifyDoctor = async (req, res) => {
  try {
    const doctor = await User.findById(req.params.id);
    if (!doctor || doctor.role !== 'doctor') {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

    const { status } = req.body;
    if (!['verified', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status. Use: verified, rejected, or pending' });
    }

    doctor.verificationStatus = status;
    await doctor.save();

    res.status(200).json({
      success: true,
      message: `Doctor verification status updated to ${status}`,
      user: {
        id: doctor._id,
        name: doctor.name,
        email: doctor.email,
        role: doctor.role,
        verificationStatus: doctor.verificationStatus,
      },
    });
  } catch (err) {
    console.error('VerifyDoctor Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get all appointments (admin only)
// @route   GET /api/admin/appointments
// @access  Private (admin only)
export const getAllAppointments = async (req, res) => {
  try {
    const appointments = await Appointment.find()
      .select('patient doctor date time type fee status createdAt')
      .populate('patient', 'name avatar')
      .populate('doctor', 'name speciality avatar')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      appointments,
    });
  } catch (err) {
    console.error('GetAllAppointments Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get one appointment's safe admin details
// @route   GET /api/admin/appointments/:id
// @access  Private (admin only)
export const getAppointmentById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID' });
    }

    const appointment = await Appointment.findById(req.params.id)
      .select('patient doctor date time type fee status reports createdAt')
      .populate('patient', 'name avatar')
      .populate('doctor', 'name speciality avatar');

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    return res.status(200).json({ success: true, appointment });
  } catch (err) {
    console.error('GetAppointmentById Error:', err.message);
    return res.status(500).json({ success: false, message: 'Unable to load appointment' });
  }
};

// @desc    Get doctor documents by user ID (admin only)
// @route   GET /api/admin/users/:id/documents
// @access  Private (admin only)
export const getDoctorDocuments = async (req, res) => {
  try {
    const doctor = await User.findById(req.params.id);
    if (!doctor || doctor.role !== 'doctor') {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

    let docRecord = await Document.findOne({ doctor: doctor._id });
    if (!docRecord) {
      docRecord = { pmdc: '', degree: '', specialization: '', experience: '' };
    }

    res.status(200).json({
      success: true,
      documents: {
        pmdc: docRecord.pmdc || '',
        degree: docRecord.degree || '',
        specialization: docRecord.specialization || '',
        experience: docRecord.experience || '',
      },
      verificationStatus: doctor.verificationStatus || 'pending',
    });
  } catch (err) {
    console.error('GetDoctorDocuments Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Create a new category
// @route   POST /api/admin/categories
// @access  Private (admin only)
export const createCategory = async (req, res) => {
  try {
    const { name, icon } = req.body;
    if (!name || !icon) {
      return res.status(400).json({ success: false, message: 'Name and icon are required' });
    }

    const existing = await Category.findOne({ name: name.trim() });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Category already exists' });
    }

    const category = await Category.create({ name: name.trim(), icon: icon.trim() });
    res.status(201).json({ success: true, category });
  } catch (err) {
    console.error('CreateCategory Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Update a category
// @route   PUT /api/admin/categories/:id
// @access  Private (admin only)
export const updateCategory = async (req, res) => {
  try {
    const { name, icon } = req.body;
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }

    if (name) category.name = name.trim();
    if (icon) category.icon = icon.trim();
    await category.save();

    res.status(200).json({ success: true, category });
  } catch (err) {
    console.error('UpdateCategory Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Delete a category
// @route   DELETE /api/admin/categories/:id
// @access  Private (admin only)
export const deleteCategory = async (req, res) => {
  try {
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }
    res.status(200).json({ success: true, message: 'Category deleted successfully' });
  } catch (err) {
    console.error('DeleteCategory Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};
