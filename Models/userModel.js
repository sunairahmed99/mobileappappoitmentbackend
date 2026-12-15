import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    lowercase: true,
    trim: true,
  },
  phone: {
    type: String,
    required: [true, 'Phone number is required'],
    trim: true,
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
  },
  role: {
    type: String,
    enum: ['patient', 'doctor', 'admin'],
    required: [true, 'Role is required'],
  },
  avatar: {
    type: String,
    default: '',
  },
  googleId: { type: String, unique: true, sparse: true },
  isGoogleLogin: { type: Boolean, default: false },
  pushToken: { type: String, default: null },
  isVerified: {
    type: Boolean,
    default: false,
  },
  verificationCode: {
    type: String,
    default: null,
  },
  verificationCodeExpires: {
    type: Date,
    default: null,
  },
  resetPasswordCode: {
    type: String,
    default: null,
  },
  resetPasswordExpires: {
    type: Date,
    default: null,
  },
  twoFactorCode: {
    type: String,
    default: null,
  },
  twoFactorCodeExpires: {
    type: Date,
    default: null,
  },
  // Doctor specific fields
  speciality: {
    type: String,
    required: function() { return this.role === 'doctor'; },
    trim: true,
  },
  hospital: {
    type: String,
    required: function() { return this.role === 'doctor'; },
    trim: true,
  },
  description: {
    type: String,
    trim: true,
    default: '',
  },

  schedule: {
    isAvailable: {
      type: Boolean,
      default: true,
    },
    workingDays: {
      type: [String],
      default: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    },
    slotDuration: {
      type: Number,
      default: 30,
    },
    slots: {
      type: [{
        start: { type: String, default: '' },
        end: { type: String, default: '' },
        active: { type: Boolean, default: false }
      }],
      default: [
        { start: '09:00 AM', end: '10:00 AM', active: true },
        { start: '12:00 PM', end: '01:00 PM', active: false },
        { start: '04:00 PM', end: '05:00 PM', active: false },
        { start: '07:00 PM', end: '08:00 PM', active: false },
        { start: '09:00 PM', end: '10:00 PM', active: false }
      ]
    },
    slotPrices: {
      type: {
        10:  { type: Number, default: 200 },
        15:  { type: Number, default: 300 },
        20:  { type: Number, default: 400 },
        30:  { type: Number, default: 500 },
        45:  { type: Number, default: 700 },
        60:  { type: Number, default: 1000 },
      },
      default: {
        10: 200,
        15: 300,
        20: 400,
        30: 500,
        45: 700,
        60: 1000,
      }
    },
    activeSlots: {
      type: [String],
      default: []
    }
  },
  verificationStatus: {
    type: String,
    enum: ['pending', 'verified', 'rejected'],
    default: 'pending'
  }
}, {
  timestamps: true,
});

userSchema.index({ email: 1, role: 1 }, { unique: true });

// Hash password before saving
userSchema.pre('save', async function() {
  if (!this.isModified('password')) return;
  
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model('User', userSchema);
export default User;
