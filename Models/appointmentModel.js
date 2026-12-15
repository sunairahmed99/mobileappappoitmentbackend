import mongoose from 'mongoose';

const appointmentSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: String,
      required: true,
    },
    time: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      default: 'Video Call',
    },
    fee: {
      type: String,
      default: 'PKR 300',
    },
    status: {
      type: String,
      enum: ['Pending Payment', 'Upcoming', 'Completed', 'Cancelled'],
      default: 'Pending Payment',
    },
    paymentStatus: { type: String, enum: ['Pending', 'Paid', 'Failed'], default: 'Pending' },
    paymentIntentId: { type: String, default: null },
    bookingIdempotencyKey: { type: String, unique: true, sparse: true },
    checkoutSessionId: { type: String, default: null },
    checkoutAttempt: { type: Number, default: 0 },
    paymentIdempotencyKey: { type: String, default: null },
    reports: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

const Appointment = mongoose.model('Appointment', appointmentSchema);
export default Appointment;
