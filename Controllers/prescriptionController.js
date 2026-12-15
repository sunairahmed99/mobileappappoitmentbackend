import Prescription from '../Models/prescriptionModel.js';
import Appointment from '../Models/appointmentModel.js';

// @desc    Create a new prescription (doctor only)
// @route   POST /api/prescriptions
// @access  Private (doctor only)
export const createPrescription = async (req, res) => {
  try {
    const { appointmentId, diagnosis, medicines, tests, advice, followUpDate } = req.body;

    if (!appointmentId) {
      return res.status(400).json({ success: false, message: 'appointmentId is required.' });
    }

    // Verify the appointment exists and belongs to this doctor
    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    if (appointment.doctor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized. This appointment is not yours.' });
    }

    // Check if prescription already exists for this appointment
    let prescription = await Prescription.findOne({ appointment: appointmentId });

    if (prescription) {
      // Update existing prescription
      prescription.diagnosis = diagnosis || prescription.diagnosis;
      prescription.medicines = medicines || prescription.medicines;
      prescription.tests = tests || prescription.tests;
      prescription.advice = advice || prescription.advice;
      prescription.followUpDate = followUpDate || prescription.followUpDate;
      await prescription.save();
    } else {
      // Create new prescription
      prescription = await Prescription.create({
        appointment: appointmentId,
        doctor: req.user._id,
        patient: appointment.patient,
        diagnosis: diagnosis || '',
        medicines: medicines || [],
        tests: tests || [],
        advice: advice || '',
        followUpDate: followUpDate || '',
      });
    }

    await prescription.populate('doctor', 'name speciality hospital avatar');
    await prescription.populate('patient', 'name');

    res.status(200).json({
      success: true,
      message: 'Prescription saved successfully.',
      prescription,
    });
  } catch (err) {
    console.error('CreatePrescription Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get prescription by appointment ID
// @route   GET /api/prescriptions/appointment/:appointmentId
// @access  Private (patient/doctor)
export const getPrescriptionByAppointment = async (req, res) => {
  try {
    const { appointmentId } = req.params;

    const prescription = await Prescription.findOne({ appointment: appointmentId })
      .populate('doctor', 'name speciality hospital avatar')
      .populate('patient', 'name');

    if (!prescription) {
      return res.status(404).json({ success: false, message: 'No prescription found for this appointment.' });
    }

    // Verify the user is either the patient or the doctor
    const isPatient = prescription.patient._id.toString() === req.user._id.toString();
    const isDoctor = prescription.doctor._id.toString() === req.user._id.toString();

    if (!isPatient && !isDoctor) {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    res.status(200).json({
      success: true,
      prescription,
    });
  } catch (err) {
    console.error('GetPrescription Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get all prescriptions for logged-in doctor
// @route   GET /api/prescriptions/doctor
// @access  Private (doctor only)
export const getDoctorPrescriptions = async (req, res) => {
  try {
    const prescriptions = await Prescription.find({ doctor: req.user._id })
      .populate('patient', 'name')
      .populate('appointment', 'date time')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      prescriptions,
    });
  } catch (err) {
    console.error('GetDoctorPrescriptions Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get all prescriptions for logged-in patient
// @route   GET /api/prescriptions/patient
// @access  Private (patient only)
export const getPatientPrescriptions = async (req, res) => {
  try {
    const prescriptions = await Prescription.find({ patient: req.user._id })
      .populate('doctor', 'name speciality hospital avatar')
      .populate('appointment', 'date time')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      prescriptions,
    });
  } catch (err) {
    console.error('GetPatientPrescriptions Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};
