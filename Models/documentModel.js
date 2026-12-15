import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema({
  doctor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  pmdc: {
    type: String,
    default: '',
  },
  degree: {
    type: String,
    default: '',
  },
  specialization: {
    type: String,
    default: '',
  },
  experience: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

const Document = mongoose.model('Document', documentSchema);
export default Document;
