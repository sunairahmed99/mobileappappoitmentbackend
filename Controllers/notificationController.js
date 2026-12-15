import User from '../Models/userModel.js';
import Notification from '../Models/notificationModel.js';

function scheduleExpoReceiptCheck(ticketEntries) {
  if (!ticketEntries.length) return;
  const timer = setTimeout(async () => {
    for (let offset = 0; offset < ticketEntries.length; offset += 1000) {
      const batch = ticketEntries.slice(offset, offset + 1000);
      try {
        const response = await fetch('https://exp.host/--/api/v2/push/getReceipts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(process.env.EXPO_PUSH_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_PUSH_ACCESS_TOKEN}` } : {}) },
          body: JSON.stringify({ ids: batch.map((ticket) => ticket.id) }),
        });
        if (!response.ok) continue;
        const receipts = (await response.json()).data || {};
        const invalidTokens = batch.filter((ticket) => receipts[ticket.id]?.details?.error === 'DeviceNotRegistered').map((ticket) => ticket.token);
        if (invalidTokens.length) await User.updateMany({ pushToken: { $in: invalidTokens } }, { $set: { pushToken: null } });
      } catch (error) {
        console.error('Expo receipt check failed:', error.message);
      }
    }
  }, 15 * 60 * 1000);
  timer.unref?.();
}

async function sendExpo(messages) {
  for (let offset = 0; offset < messages.length; offset += 100) {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(process.env.EXPO_PUSH_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_PUSH_ACCESS_TOKEN}` } : {}) },
      body: JSON.stringify(messages.slice(offset, offset + 100)),
    });
    if (!response.ok) throw new Error(`Expo push request failed (${response.status})`);
    const result = await response.json();
    const invalidTokens = (result.data || []).flatMap((ticket, index) => ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered' ? [messages[offset + index].to] : []);
    if (invalidTokens.length) await User.updateMany({ pushToken: { $in: invalidTokens } }, { $set: { pushToken: null } });
    const ticketEntries = (result.data || []).flatMap((ticket, index) => ticket.id ? [{ id: ticket.id, token: messages[offset + index].to }] : []);
    scheduleExpoReceiptCheck(ticketEntries);
  }
}

export const savePushToken = async (req, res) => {
  const { pushToken } = req.body;
  if (typeof pushToken !== 'string' || !/^Expo(nent)?PushToken\[.+\]$/.test(pushToken)) return res.status(400).json({ success: false, message: 'Invalid Expo push token.' });
  await User.findByIdAndUpdate(req.user._id, { pushToken });
  res.json({ success: true });
};

export const removePushToken = async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, { $set: { pushToken: null } });
  res.json({ success: true });
};

export const getNotifications = async (req, res) => {
  const notifications = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100).lean();
  res.json({ success: true, notifications });
};

export const readNotification = async (req, res) => {
  await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { $set: { readAt: new Date() } });
  res.json({ success: true });
};

export const markAllNotificationsRead = async (req, res) => {
  await Notification.updateMany({ user: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
  res.json({ success: true });
};

export const clearNotifications = async (req, res) => {
  await Notification.deleteMany({ user: req.user._id });
  res.json({ success: true });
};

export const sendAdminPush = async (req, res) => {
  try {
    const { userId, title, body, data = {} } = req.body;
    if (!userId || !title || !body) return res.status(400).json({ success: false, message: 'userId, title, and body are required.' });
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    await Notification.create({ user: user._id, title, body, data });
    if (user.pushToken) await sendExpo([{ to: user.pushToken, sound: 'default', title, body, data }]);
    res.json({ success: true });
  } catch (error) {
    console.error('Admin push error:', error.message);
    res.status(502).json({ success: false, message: 'Notification could not be delivered.' });
  }
};

export const sendAdminCampaign = async (req, res) => {
  try {
    const { title, body, data = {}, role = 'patient' } = req.body;
    if (!title || !body || !['patient', 'doctor'].includes(role)) return res.status(400).json({ success: false, message: 'A title, body, and valid audience role are required.' });
    const users = await User.find({ role }).select('_id pushToken');
    const records = users.map((user) => ({ user: user._id, title, body, data }));
    if (records.length) await Notification.insertMany(records);
    const messages = users.filter((user) => user.pushToken).map((user) => ({ to: user.pushToken, sound: 'default', title, body, data }));
    await sendExpo(messages);
    res.json({ success: true, notifiedUsers: users.length, pushTokens: messages.length });
  } catch (error) {
    console.error('Admin campaign error:', error.message);
    res.status(502).json({ success: false, message: 'Campaign could not be sent.' });
  }
};
