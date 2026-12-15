import User from '../Models/userModel.js';
import Review from '../Models/reviewModel.js';
import Document from '../Models/documentModel.js';
import Appointment from '../Models/appointmentModel.js';

// @desc    Get logged-in doctor's profile
// @route   GET /api/doctor/profile
// @access  Private (doctor only)
export const getDoctorProfile = async (req, res) => {
  try {
    const doctor = req.user; // set by protect middleware

    res.status(200).json({
      success: true,
      user: {
        id: doctor._id,
        name: doctor.name,
        email: doctor.email,
        phone: doctor.phone,
        role: doctor.role,
        avatar: doctor.avatar,
        speciality: doctor.speciality,
        hospital: doctor.hospital,
        description: doctor.description,
        verificationStatus: doctor.verificationStatus,
      },
    });
  } catch (err) {
    console.error('GetDoctorProfile Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Update logged-in doctor's profile (email NOT allowed)
// @route   PUT /api/doctor/profile
// @access  Private (doctor only)
export const updateDoctorProfile = async (req, res) => {
  try {
    const { name, phone, speciality, hospital, avatar, description } = req.body;

    // Explicitly block email change
    if (req.body.email) {
      return res.status(400).json({ success: false, message: 'Email cannot be changed.' });
    }

    const doctor = await User.findById(req.user._id);

    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

    if (name !== undefined) doctor.name = name.trim();
    if (phone !== undefined) doctor.phone = phone.trim();
    if (speciality !== undefined) doctor.speciality = speciality.trim();
    if (hospital !== undefined) doctor.hospital = hospital.trim();
    if (avatar !== undefined) doctor.avatar = avatar.trim();
    if (description !== undefined) doctor.description = description.trim();

    // Any profile change requires admin re-verification
    doctor.verificationStatus = 'pending';

    await doctor.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      verificationStatus: doctor.verificationStatus,
      user: {
        id: doctor._id,
        name: doctor.name,
        email: doctor.email,
        phone: doctor.phone,
        role: doctor.role,
        avatar: doctor.avatar,
        speciality: doctor.speciality,
        hospital: doctor.hospital,
        description: doctor.description,
        verificationStatus: doctor.verificationStatus,
      },
    });
  } catch (err) {
    console.error('UpdateDoctorProfile Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get all doctors list (for patients)
// @route   GET /api/doctor
// @access  Private (Patient/Doctor)
export const getAllDoctors = async (req, res) => {
  try {
    const doctors = await User.find({
      role: 'doctor',
      isVerified: true,
      verificationStatus: 'verified',
    });

    // Aggregate average rating and review counts
    const ratings = await Review.aggregate([
      {
        $group: {
          _id: '$doctor',
          avgRating: { $avg: '$rating' },
          numReviews: { $sum: 1 }
        }
      }
    ]);
    const ratingsMap = {};
    ratings.forEach(r => {
      ratingsMap[r._id.toString()] = {
        avgRating: Math.round(r.avgRating * 10) / 10,
        numReviews: r.numReviews
      };
    });

    const mappedDoctors = doctors.map(doc => {
      const slotPrices = doc.schedule?.slotPrices || {};
      // Always use 15-min price for display
      const price = slotPrices['15'] || slotPrices[15] || 300;
      const docRatingInfo = ratingsMap[doc._id.toString()] || { avgRating: 5.0, numReviews: 0 };
      const isAvailable = doc.schedule?.isAvailable !== false; // default true if not set
      return {
        id: doc._id.toString(),
        name: doc.name,
        speciality: doc.speciality || 'General Medicine',
        rating: docRatingInfo.avgRating,
        numReviews: docRatingInfo.numReviews,
        price,
        image: doc.avatar || 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&q=80&w=150',
        hospital: doc.hospital || 'City General Hospital',
        isVerified: doc.isVerified,
        verificationStatus: doc.verificationStatus,
        slotDuration: 15,
        slotPrices: doc.schedule?.slotPrices || { 10: 200, 15: 300, 20: 400, 30: 500, 45: 700, 60: 1000 },
        isAvailable,
      };
    });

    res.status(200).json({
      success: true,
      doctors: mappedDoctors,
    });
  } catch (err) {
    console.error('GetAllDoctors Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get logged-in doctor's schedule
// @route   GET /api/doctor/schedule
// @access  Private (doctor only)
export const getDoctorSchedule = async (req, res) => {
  try {
    const doctor = await User.findById(req.user._id);
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

    const DEFAULT_SLOT_PRICES = { 10: 200, 15: 300, 20: 400, 30: 500, 45: 700, 60: 1000 };
    res.status(200).json({
      success: true,
      schedule: doctor.schedule ? {
        ...doctor.schedule.toObject ? doctor.schedule.toObject() : doctor.schedule,
        slotPrices: doctor.schedule.slotPrices || DEFAULT_SLOT_PRICES,
        activeSlots: doctor.schedule.activeSlots || [],
      } : {
        isAvailable: true,
        workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        slotDuration: 30,
        slotPrices: DEFAULT_SLOT_PRICES,
        slots: [
          { start: '09:00 AM', end: '10:00 AM', active: true },
          { start: '12:00 PM', end: '01:00 PM', active: false },
          { start: '04:00 PM', end: '05:00 PM', active: false },
          { start: '07:00 PM', end: '08:00 PM', active: false },
          { start: '09:00 PM', end: '10:00 PM', active: false }
        ],
        activeSlots: []
      }
    });
  } catch (err) {
    console.error('GetDoctorSchedule Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Update logged-in doctor's schedule
// @route   PUT /api/doctor/schedule
// @access  Private (doctor only)
export const updateDoctorSchedule = async (req, res) => {
  try {
    const { isAvailable, workingDays, slotDuration, slots, slotPrices, activeSlots } = req.body;
    console.log("Updating schedule with body:", req.body);

    const doctor = await User.findById(req.user._id);
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

    if (!doctor.schedule) {
      doctor.schedule = {};
    }

    if (isAvailable !== undefined) doctor.schedule.isAvailable = isAvailable;
    if (workingDays !== undefined) doctor.schedule.workingDays = workingDays;
    if (slotDuration !== undefined) doctor.schedule.slotDuration = slotDuration;
    
    if (slots !== undefined) {
      // Ensure we have at most 5 slots and they conform to schema
      const formattedSlots = slots.slice(0, 5).map(slot => ({
        start: slot.start ? slot.start.trim() : '',
        end: slot.end ? slot.end.trim() : '',
        active: !!slot.active
      }));
      
      // If we received fewer than 5 slots, fill up the rest with defaults/empty
      while (formattedSlots.length < 5) {
        formattedSlots.push({ start: '', end: '', active: false });
      }
      
      doctor.schedule.slots = formattedSlots;
    }

    // Save slotPrices (price per duration in PKR)
    if (slotPrices !== undefined) {
      doctor.schedule.slotPrices = slotPrices;
    }

    // Save activeSlots (custom activated time slots)
    if (activeSlots !== undefined) {
      doctor.schedule.activeSlots = activeSlots;
    }

    // Force Mongoose to recognize changes in the nested schedule object
    doctor.markModified('schedule');

    await doctor.save();
    console.log("Schedule saved successfully:", doctor.schedule);

    res.status(200).json({
      success: true,
      message: 'Schedule updated successfully.',
      schedule: doctor.schedule
    });
  } catch (err) {
    console.error('UpdateDoctorSchedule Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get specific doctor's schedule (public for patients)
// @route   GET /api/doctor/:id/schedule
// @access  Private (Patient/Doctor)
export const getDoctorSchedulePublic = async (req, res) => {
  try {
    const doctor = await User.findById(req.params.id);
    if (!doctor || doctor.role !== 'doctor') {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

    const DEFAULT_SLOT_PRICES = { 10: 200, 15: 300, 20: 400, 30: 500, 45: 700, 60: 1000 };
    res.status(200).json({
      success: true,
      schedule: doctor.schedule ? {
        ...doctor.schedule.toObject ? doctor.schedule.toObject() : doctor.schedule,
        slotPrices: doctor.schedule.slotPrices || DEFAULT_SLOT_PRICES,
        activeSlots: doctor.schedule.activeSlots || [],
      } : {
        isAvailable: true,
        workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
        slotDuration: 30,
        slotPrices: DEFAULT_SLOT_PRICES,
        slots: [
          { start: '09:00 AM', end: '10:00 AM', active: true },
          { start: '12:00 PM', end: '01:00 PM', active: false },
          { start: '04:00 PM', end: '05:00 PM', active: false },
          { start: '07:00 PM', end: '08:00 PM', active: false },
          { start: '09:00 PM', end: '10:00 PM', active: false }
        ],
        activeSlots: []
      }
    });
  } catch (err) {
    console.error('GetDoctorSchedulePublic Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get logged-in doctor's documents
// @route   GET /api/doctor/documents
// @access  Private (Doctor only)
export const getDoctorDocuments = async (req, res) => {
  try {
    const doctor = await User.findById(req.user._id);
    if (!doctor || doctor.role !== 'doctor') {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

    let docRecord = await Document.findOne({ doctor: doctor._id });
    if (!docRecord) {
      docRecord = await Document.create({ doctor: doctor._id });
    }

    res.status(200).json({
      success: true,
      documents: {
        pmdc: docRecord.pmdc || '',
        degree: docRecord.degree || '',
        specialization: docRecord.specialization || '',
        experience: docRecord.experience || '',
      },
      verificationStatus: doctor.verificationStatus || 'pending'
    });
  } catch (err) {
    console.error('GetDoctorDocuments Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Update logged-in doctor's documents
// @route   PUT /api/doctor/documents
// @access  Private (Doctor only)
export const updateDoctorDocuments = async (req, res) => {
  try {
    const doctor = await User.findById(req.user._id);
    if (!doctor || doctor.role !== 'doctor') {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

    const { documents } = req.body;

    let docRecord = await Document.findOne({ doctor: doctor._id });
    if (!docRecord) {
      docRecord = new Document({ doctor: doctor._id });
    }

    if (documents) {
      docRecord.pmdc = documents.pmdc || '';
      docRecord.degree = documents.degree || '';
      docRecord.specialization = documents.specialization || '';
      docRecord.experience = documents.experience || '';

      await docRecord.save();

      // Documents uploaded — always set to pending to require admin re-verification
      doctor.verificationStatus = 'pending';
      await doctor.save();
    }

    res.status(200).json({
      success: true,
      message: 'Documents updated successfully.',
      documents: {
        pmdc: docRecord.pmdc || '',
        degree: docRecord.degree || '',
        specialization: docRecord.specialization || '',
        experience: docRecord.experience || '',
      },
      verificationStatus: doctor.verificationStatus
    });
  } catch (err) {
    console.error('UpdateDoctorDocuments Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get doctor dashboard stats (rating, earnings, counts)
// @route   GET /api/doctor/stats
// @access  Private (doctor only)
export const getDoctorStats = async (req, res) => {
  try {
    const doctorId = req.user._id;

    // ─── Auto-complete past appointments ─────────────────────────────
    const now = new Date();
    const upcomingAppts = await Appointment.find({ doctor: doctorId, status: 'Upcoming' });
    const idsToUpdate = [];
    for (const appt of upcomingAppts) {
      try {
        const apptDate = new Date(`${appt.date.trim()} ${appt.time.trim()} +0500`);
        if (apptDate < now) {
          idsToUpdate.push(appt._id);
        }
      } catch (e) { /* skip */ }
    }
    if (idsToUpdate.length > 0) {
      await Appointment.updateMany(
        { _id: { $in: idsToUpdate } },
        { $set: { status: 'Completed' } }
      );
      console.log(`[Stats] Auto-completed ${idsToUpdate.length} past appointment(s)`);
    }

    // --- Average Rating ---
    const ratingAgg = await Review.aggregate([
      { $match: { doctor: doctorId } },
      { $group: { _id: null, avgRating: { $avg: '$rating' }, numReviews: { $sum: 1 } } },
    ]);
    const avgRating = ratingAgg.length > 0 ? Math.round(ratingAgg[0].avgRating * 10) / 10 : 0;
    const numReviews = ratingAgg.length > 0 ? ratingAgg[0].numReviews : 0;

    // --- Earnings from ALL appointments (total revenue) ---
    const allAppts = await Appointment.find({ doctor: doctorId });
    let totalEarnings = 0;
    for (const appt of allAppts) {
      const num = parseFloat(appt.fee.replace(/[^0-9.]/g, ''));
      if (!isNaN(num)) totalEarnings += num;
    }

    // --- Unique patients count ---
    const patientAgg = await Appointment.distinct('patient', { doctor: doctorId });

    // --- Today's appointments count ---
    const today = new Date();
    const day = today.getDate();
    const monthsFull = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const month = monthsFull[today.getMonth()];
    const year = today.getFullYear();
    const todayDateStr = `${day} ${month} ${year}`.toLowerCase();

    const allDoctorAppts = await Appointment.find({ doctor: doctorId });
    const todayCount = allDoctorAppts.filter(a => a.date.toLowerCase().includes(todayDateStr) || a.date.toLowerCase().includes('today')).length;

    res.status(200).json({
      success: true,
      stats: {
        avgRating,
        numReviews,
        totalEarnings,
        totalPatients: patientAgg.length,
        todayAppointments: todayCount,
      },
    });
  } catch (err) {
    console.error('GetDoctorStats Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};
