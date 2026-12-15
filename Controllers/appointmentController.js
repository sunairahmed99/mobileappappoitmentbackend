import Appointment from '../Models/appointmentModel.js';
import User from '../Models/userModel.js';

// @desc    Book a new appointment
// @route   POST /api/appointments
// @access  Private (patient only)
export const bookAppointment = async (req, res) => {
  try {
    const { doctorId, date, time, type } = req.body;
    const bookingIdempotencyKey = req.get('Idempotency-Key');

    if (!doctorId || !date || !time) {
      return res.status(400).json({ success: false, message: 'doctorId, date, and time are required.' });
    }

    if (bookingIdempotencyKey) {
      const previous = await Appointment.findOne({ bookingIdempotencyKey, patient: req.user._id }).populate('doctor', 'name speciality avatar hospital');
      if (previous) return res.status(200).json({ success: true, message: 'Existing appointment reservation returned.', appointment: _formatAppointment(previous) });
    }

    // Verify doctor exists
    const doctor = await User.findById(doctorId);
    if (!doctor || doctor.role !== 'doctor') {
      return res.status(404).json({ success: false, message: 'Doctor not found.' });
    }

    const amount = Number(doctor.schedule?.slotPrices?.['15'] || 300);
    const appointment = await Appointment.create({
      patient: req.user._id,
      doctor: doctorId,
      date,
      time,
      type: type || 'Video Call',
      fee: `PKR ${amount}`,
      status: 'Pending Payment',
      paymentStatus: 'Pending',
      bookingIdempotencyKey,
    });

    // Populate doctor details for response
    await appointment.populate('doctor', 'name speciality avatar hospital');

    // ─── Send confirmation emails ──────────────────────────────────────
    res.status(201).json({
      success: true,
      message: 'Appointment reserved. Complete payment to confirm it.',
      appointment: _formatAppointment(appointment),
    });
  } catch (err) {
    if (err.code === 11000 && req.get('Idempotency-Key')) {
      const existing = await Appointment.findOne({ bookingIdempotencyKey: req.get('Idempotency-Key'), patient: req.user._id }).populate('doctor', 'name speciality avatar hospital');
      if (existing) return res.status(200).json({ success: true, message: 'Existing appointment reservation returned.', appointment: _formatAppointment(existing) });
    }
    console.error('BookAppointment Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get all appointments for logged-in patient
// @route   GET /api/appointments
// @access  Private (patient only)
export const getMyAppointments = async (req, res) => {
  try {
    // First, auto-complete any past upcoming appointments
    await _autoCompletePastAppointments({ patient: req.user._id });

    const appointments = await Appointment.find({ patient: req.user._id })
      .populate('doctor', 'name speciality avatar hospital')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      appointments: appointments.map(_formatAppointment),
    });
  } catch (err) {
    console.error('GetMyAppointments Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Cancel an appointment
// @route   PATCH /api/appointments/:id/cancel
// @access  Private (patient only)
export const cancelAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    // Ensure this appointment belongs to the requesting patient
    if (appointment.patient.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    if (appointment.status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Appointment is already cancelled.' });
    }

    appointment.status = 'Cancelled';
    if (appointment.paymentStatus !== 'Paid') appointment.bookingIdempotencyKey = undefined;
    await appointment.save();

    await appointment.populate('doctor', 'name speciality avatar hospital');

    res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully.',
      appointment: _formatAppointment(appointment),
    });
  } catch (err) {
    console.error('CancelAppointment Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Upload a report filename to an appointment
// @route   PATCH /api/appointments/:id/report
// @access  Private (patient only)
export const uploadReport = async (req, res) => {
  try {
    const { fileName } = req.body;
    if (!fileName) {
      return res.status(400).json({ success: false, message: 'fileName is required.' });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    if (appointment.patient.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    if (appointment.reports.includes(fileName)) {
      return res.status(400).json({ success: false, message: 'Report already uploaded.' });
    }

    appointment.reports.push(fileName);
    await appointment.save();
    await appointment.populate('doctor', 'name speciality avatar hospital');

    res.status(200).json({
      success: true,
      message: 'Report uploaded successfully.',
      appointment: _formatAppointment(appointment),
    });
  } catch (err) {
    console.error('UploadReport Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Remove a report from an appointment
// @route   PATCH /api/appointments/:id/report/remove
// @access  Private (patient only)
export const removeReport = async (req, res) => {
  try {
    const { fileName } = req.body;
    if (!fileName) {
      return res.status(400).json({ success: false, message: 'fileName is required.' });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    if (appointment.patient.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    appointment.reports = appointment.reports.filter((r) => r !== fileName);
    await appointment.save();
    await appointment.populate('doctor', 'name speciality avatar hospital');

    res.status(200).json({
      success: true,
      message: 'Report removed successfully.',
      appointment: _formatAppointment(appointment),
    });
  } catch (err) {
    console.error('RemoveReport Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Reschedule an appointment
// @route   PATCH /api/appointments/:id/reschedule
// @access  Private (patient only)
export const rescheduleAppointment = async (req, res) => {
  try {
    const { date, time } = req.body;
    if (!date || !time) {
      return res.status(400).json({ success: false, message: 'date and time are required.' });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    if (appointment.patient.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    appointment.date = date;
    appointment.time = time;
    await appointment.save();
    await appointment.populate('doctor', 'name speciality avatar hospital');

    res.status(200).json({
      success: true,
      message: 'Appointment rescheduled successfully.',
      appointment: _formatAppointment(appointment),
    });
  } catch (err) {
    console.error('RescheduleAppointment Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get all appointments for logged-in doctor
// @route   GET /api/appointments/doctor
// @access  Private (doctor only)
export const getDoctorAppointments = async (req, res) => {
  try {
    // First, auto-complete any past upcoming appointments
    await _autoCompletePastAppointments({ doctor: req.user._id });

    const appointments = await Appointment.find({ doctor: req.user._id, status: { $ne: 'Pending Payment' } })
      .populate('patient', 'name email phone avatar')
      .sort({ createdAt: -1 });

    const formatted = appointments.map((appt) => {
      const patient = appt.patient;
      return {
        id: appt._id.toString(),
        patient: {
          id: patient._id.toString(),
          name: patient.name || '',
          email: patient.email || '',
          phone: patient.phone || '',
          avatar: patient.avatar || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=150',
        },
        date: appt.date,
        time: appt.time,
        type: appt.type,
        fee: appt.fee,
        status: appt.status,
        reports: appt.reports,
        createdAt: appt.createdAt,
      };
    });

    res.status(200).json({
      success: true,
      appointments: formatted,
    });
  } catch (err) {
    console.error('GetDoctorAppointments Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// --- helper: auto-complete past appointments ---
async function _autoCompletePastAppointments(filter) {
  const now = new Date();

  const upcomingAppts = await Appointment.find({
    ...filter,
    status: 'Upcoming',
  });

  const idsToUpdate = [];

  for (const appt of upcomingAppts) {
    try {
      // Parse date like "20 July 2026" + time like "07:45 PM" — Pakistan timezone
      const apptDate = new Date(`${appt.date.trim()} ${appt.time.trim()} +0500`);

      if (apptDate < now) {
        idsToUpdate.push(appt._id);
      }
    } catch (e) {
      // skip if parsing fails
    }
  }

  if (idsToUpdate.length > 0) {
    await Appointment.updateMany(
      { _id: { $in: idsToUpdate } },
      { $set: { status: 'Completed' } }
    );
    console.log(`Auto-completed ${idsToUpdate.length} past appointment(s)`);
  }
}

// --- helper ---
function _formatAppointment(appt) {
  const doc = appt.doctor;
  return {
    id: appt._id.toString(),
    doctor: {
      id: doc._id ? doc._id.toString() : doc.toString(),
      name: doc.name || '',
      speciality: doc.speciality || 'General Medicine',
      image: doc.avatar || 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&q=80&w=150',
      hospital: doc.hospital || '',
    },
    date: appt.date,
    time: appt.time,
    type: appt.type,
    fee: appt.fee,
    status: appt.status,
    reports: appt.reports,
    createdAt: appt.createdAt,
  };
}
