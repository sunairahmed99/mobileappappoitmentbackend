import Favorite from '../Models/favoriteModel.js';
import User from '../Models/userModel.js';

// ─── Toggle favorite (add if not exists, remove if exists) ───────────────────
// POST /api/favorites/toggle/:doctorId
// Access: Private (Patient)
export const toggleFavorite = async (req, res) => {
  try {
    const patientId = req.user._id;
    const { doctorId } = req.params;

    // Check doctor exists and is a verified doctor
    const doctor = await User.findOne({
      _id: doctorId,
      role: 'doctor',
      verificationStatus: 'verified',
    });

    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

    const existing = await Favorite.findOne({ patient: patientId, doctor: doctorId });

    if (existing) {
      // Already favorited → remove it
      await Favorite.deleteOne({ _id: existing._id });
      return res.status(200).json({ success: true, isFavorited: false, message: 'Removed from favorites' });
    } else {
      // Not favorited → add it
      await Favorite.create({ patient: patientId, doctor: doctorId });
      return res.status(201).json({ success: true, isFavorited: true, message: 'Added to favorites' });
    }
  } catch (err) {
    console.error('ToggleFavorite Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// ─── Get all favorites for logged-in patient ─────────────────────────────────
// GET /api/favorites
// Access: Private (Patient)
export const getMyFavorites = async (req, res) => {
  try {
    const patientId = req.user._id;

    const favorites = await Favorite.find({ patient: patientId }).populate(
      'doctor',
      'name speciality avatar hospital isVerified verificationStatus schedule'
    );

    const doctors = favorites.map((fav) => {
      const doc = fav.doctor;
      const slotPrices = doc.schedule?.slotPrices || {};
      const price = slotPrices['15'] || slotPrices[15] || 300;
      return {
        id: doc._id.toString(),
        name: doc.name,
        speciality: doc.speciality || 'General Medicine',
        rating: 4.8,
        price,
        image:
          doc.avatar ||
          'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&q=80&w=150',
        hospital: doc.hospital || 'City General Hospital',
        isVerified: doc.isVerified,
        verificationStatus: doc.verificationStatus,
        slotDuration: 15,
        slotPrices: doc.schedule?.slotPrices || { 15: 300 },
        favoriteId: fav._id.toString(),
      };
    });

    res.status(200).json({ success: true, favorites: doctors });
  } catch (err) {
    console.error('GetMyFavorites Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// ─── Check if a specific doctor is favorited ─────────────────────────────────
// GET /api/favorites/check/:doctorId
// Access: Private (Patient)
export const checkFavorite = async (req, res) => {
  try {
    const patientId = req.user._id;
    const { doctorId } = req.params;

    const existing = await Favorite.findOne({ patient: patientId, doctor: doctorId });
    res.status(200).json({ success: true, isFavorited: !!existing });
  } catch (err) {
    console.error('CheckFavorite Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};
