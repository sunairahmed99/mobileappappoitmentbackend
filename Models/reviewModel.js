import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Review must belong to a patient.'],
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Review must target a doctor.'],
    },
    rating: {
      type: Number,
      required: [true, 'Review must have a rating.'],
      min: [1, 'Rating must be at least 1.'],
      max: [5, 'Rating must be at most 5.'],
    },
    comment: {
      type: String,
      trim: true,
      required: [true, 'Review must have a comment.'],
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate reviews: One review per patient per doctor
reviewSchema.index({ patient: 1, doctor: 1 }, { unique: true });

const Review = mongoose.model('Review', reviewSchema);
export default Review;
