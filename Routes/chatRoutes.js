import express from 'express';
import {
  getOrCreateConversation,
  getMessages,
  markAsRead,
  getMyConversations,
  sendMessage,
} from '../Controllers/chatController.js';
import { protect } from '../Utils/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/conversations', getMyConversations);
router.get('/conversation/:appointmentId', getOrCreateConversation);
router.get('/conversation/:appointmentId/messages', getMessages);
router.put('/conversation/:appointmentId/read', markAsRead);
router.post('/conversation/:appointmentId/message', sendMessage);

export default router;
