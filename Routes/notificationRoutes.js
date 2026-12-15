import express from 'express';
import { clearNotifications, getNotifications, markAllNotificationsRead, readNotification, removePushToken, savePushToken, sendAdminCampaign, sendAdminPush } from '../Controllers/notificationController.js';
import { protect, restrictTo } from '../Utils/authMiddleware.js';
import { rateLimit } from '../Utils/rateLimit.js';

const router = express.Router();
router.use(protect);
router.post('/push-token', savePushToken);
router.delete('/push-token', removePushToken);
router.get('/', getNotifications);
router.patch('/mark-all-read', markAllNotificationsRead);
router.patch('/:id/read', readNotification);
router.delete('/', clearNotifications);
router.post('/send-push', restrictTo('admin'), rateLimit({ limit: 10 }), sendAdminPush);
router.post('/send-deal', restrictTo('admin'), rateLimit({ limit: 5 }), sendAdminCampaign);
router.post('/send-coupon', restrictTo('admin'), rateLimit({ limit: 5 }), sendAdminCampaign);
export default router;
