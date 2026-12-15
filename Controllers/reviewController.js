import Review from '../Models/reviewModel.js';
import Appointment from '../Models/appointmentModel.js';
import User from '../Models/userModel.js';

// @desc    Create a new review for a doctor
// @route   POST /api/reviews
// @access  Private (patient only)
export const createReview = async (req, res) => {
  try {
    const { doctorId, rating, comment } = req.body;

    if (!doctorId || !rating || !comment) {
      return res.status(400).json({ success: false, message: 'Doctor ID, rating, and comment are required.' });
    }

    // Verify doctor exists
    const doctor = await User.findById(doctorId);
    if (!doctor || doctor.role !== 'doctor') {
      return res.status(404).json({ success: false, message: 'Doctor not found.' });
    }

    // Check if the patient has booked an appointment with this doctor
    const hasAppointment = await Appointment.exists({
      patient: req.user._id,
      doctor: doctorId,
    });

    if (!hasAppointment) {
      return res.status(403).json({
        success: false,
        message: 'You can only review doctors with whom you have booked an appointment.',
      });
    }

    // Check if patient already reviewed this doctor
    const existingReview = await Review.findOne({
      patient: req.user._id,
      doctor: doctorId,
    });

    if (existingReview) {
      return res.status(400).json({
        success: false,
        message: 'You have already submitted a review for this doctor.',
      });
    }

    const review = await Review.create({
      patient: req.user._id,
      doctor: doctorId,
      rating: Number(rating),
      comment: comment.trim(),
    });

    // Populate patient info for response
    await review.populate('patient', 'name avatar');

    res.status(201).json({
      success: true,
      message: 'Review submitted successfully.',
      review,
    });
  } catch (err) {
    console.error('CreateReview Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get all reviews for a doctor
// @route   GET /api/reviews/doctor/:doctorId
// @access  Public
export const getDoctorReviews = async (req, res) => {
  try {
    const { doctorId } = req.params;

    const reviews = await Review.find({ doctor: doctorId })
      .populate('patient', 'name avatar')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      reviews,
    });
  } catch (err) {
    console.error('GetDoctorReviews Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Check if a patient is eligible to review a doctor
// @route   GET /api/reviews/check-eligibility/:doctorId
// @access  Private (patient only)
export const checkEligibility = async (req, res) => {
  try {
    const { doctorId } = req.params;

    const hasAppointment = await Appointment.exists({
      patient: req.user._id,
      doctor: doctorId,
    });

    const hasReviewed = await Review.exists({
      patient: req.user._id,
      doctor: doctorId,
    });

    res.status(200).json({
      success: true,
      eligible: !!hasAppointment && !hasReviewed,
      hasAppointment: !!hasAppointment,
      hasReviewed: !!hasReviewed,
    });
  } catch (err) {
    console.error('CheckEligibility Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};
