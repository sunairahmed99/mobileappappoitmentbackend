import express from 'express';
import multer from 'multer';
import cloudinary from '../Utils/cloudinary.js';
import { protect } from '../Utils/authMiddleware.js';

const router = express.Router();

// Use memory storage – no disk writes needed
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG and WEBP images are allowed'));
    }
  },
});

// @desc    Upload a single image to Cloudinary
// @route   POST /api/upload/image
// @access  Public (Allow uploads during registration)
router.post('/image', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image file provided' });
    }

    // Upload buffer directly to Cloudinary via upload_stream
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'appointment_app',
          resource_type: 'image',
          transformation: [{ width: 400, height: 400, crop: 'fill', gravity: 'face' }],
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );
      stream.end(req.file.buffer);
    });

    res.status(200).json({
      success: true,
      url: result.secure_url,
      public_id: result.public_id,
    });
  } catch (err) {
    console.error('Upload Error:', err.message);
    res.status(500).json({ success: false, message: err.message || 'Image upload failed' });
  }
});

// A separate upload filter that allows JPG, PNG, WEBP, PDF, and Word documents (DOC/DOCX)
const docUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB max for docs
  fileFilter: (req, file, cb) => {
    const allowed = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, WEBP images, PDF, and Word documents are allowed'));
    }
  },
});

// @desc    Upload a document file (JPG/PNG/WEBP/PDF/DOC/DOCX) to Cloudinary without face-cropping
// @route   POST /api/upload/document
// @access  Public
router.post('/document', docUpload.single('document'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No document file provided' });
    }

    const rawMimeTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    const isRaw = rawMimeTypes.includes(req.file.mimetype);
    
    // Upload buffer directly to Cloudinary via upload_stream
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'appointment_docs',
          resource_type: isRaw ? 'raw' : 'image',
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );
      stream.end(req.file.buffer);
    });

    res.status(200).json({
      success: true,
      url: result.secure_url,
      public_id: result.public_id,
    });
  } catch (err) {
    console.error('Doc Upload Error:', err.message);
    res.status(500).json({ success: false, message: err.message || 'Document upload failed' });
  }
});

// ─── Chat file upload (images, PDFs, docs — no transformations) ────────────
const chatUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (req, file, cb) => {
    const allowed = [
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/webp',
      'image/gif',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only images (JPG/PNG/WEBP/GIF), PDF, and Word documents are allowed'));
    }
  },
});

// @desc    Upload a file for chat (no transformations, stored in chat_files folder)
// @route   POST /api/upload/chat
// @access  Private
router.post('/chat', protect, chatUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file provided' });
    }

    const rawMimeTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    const isRaw = rawMimeTypes.includes(req.file.mimetype);

    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'chat_files',
          resource_type: isRaw ? 'raw' : 'image',
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );
      stream.end(req.file.buffer);
    });

    const isImage = req.file.mimetype.startsWith('image/');

    res.status(200).json({
      success: true,
      url: result.secure_url,
      public_id: result.public_id,
      messageType: isImage ? 'image' : 'file',
      fileName: req.file.originalname,
    });
  } catch (err) {
    console.error('Chat Upload Error:', err.message);
    res.status(500).json({ success: false, message: err.message || 'File upload failed' });
  }
});

export default router;
