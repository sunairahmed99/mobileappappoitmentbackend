import express from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import connectDB from './Config/db.js';
import { setupSocket } from './socket.js';
import authRoutes from './Routes/authRoutes.js';
import doctorRoutes from './Routes/doctorRoutes.js';
import uploadRoutes from './Routes/uploadRoutes.js';
import categoryRoutes from './Routes/categoryRoutes.js';
import favoriteRoutes from './Routes/favoriteRoutes.js';
import appointmentRoutes from './Routes/appointmentRoutes.js';
import reviewRoutes from './Routes/reviewRoutes.js';
import adminRoutes from './Routes/adminRoutes.js';
import chatRoutes from './Routes/chatRoutes.js';
import prescriptionRoutes from './Routes/prescriptionRoutes.js';
import paymentRoutes, { stripeWebhook } from './Routes/paymentRoutes.js';
import notificationRoutes from './Routes/notificationRoutes.js';

// Load environment variables
dotenv.config();

const app = express();
const server = http.createServer(app);

// Attach Socket.IO to the same HTTP server used by the standalone server.
// This initializes the socket handler when this module is imported.
setupSocket(server);

// Middleware
app.use(cors());
app.post('/api/payment/webhook', express.raw({ type: 'application/json' }), stripeWebhook);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use((req, res, next) => {
  const bodyKeys = Buffer.isBuffer(req.body) ? [] : Object.keys(req.body || {}).filter((key) => !/token|password|card|secret/i.test(key));
  console.log(`${req.method} ${req.url}`, bodyKeys);
  next();
});

// Keep health endpoints available while reporting database failures to API callers.
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'Appointment backend is running',
    health: '/health',
  });
});

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', message: 'Server is running' });
});

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('Database connection failed:', err.message);
    res.status(503).json({
      status: 'error',
      message: 'Database is unavailable. Check the DATABASE environment variable and MongoDB Atlas network/DNS settings.',
    });
  }
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/doctor', doctorRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/category', categoryRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/prescriptions', prescriptionRoutes);

export { app, server };
export default app;
