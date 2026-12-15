import { Conversation, Message } from '../Models/chatModel.js';
import Appointment from '../Models/appointmentModel.js';

// @desc    Get or create conversation for an appointment
// @route   GET /api/chat/conversation/:appointmentId
// @access  Private (patient/doctor)
export const getOrCreateConversation = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const userId = req.user._id;

    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    // Check if user is either the patient or doctor
    const isPatient = appointment.patient.toString() === userId.toString();
    const isDoctor = appointment.doctor.toString() === userId.toString();
    if (!isPatient && !isDoctor) {
      return res.status(403).json({ success: false, message: 'Not authorized for this appointment.' });
    }

    let conversation = await Conversation.findOne({ appointment: appointmentId });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [appointment.patient, appointment.doctor],
        appointment: appointmentId,
      });
    }

    // Populate participants
    await conversation.populate('participants', 'name avatar role speciality hospital');

    res.status(200).json({
      success: true,
      conversation,
    });
  } catch (err) {
    console.error('GetConversation Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get messages for a conversation
// @route   GET /api/chat/conversation/:appointmentId/messages
// @access  Private
export const getMessages = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const userId = req.user._id;

    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    const isPatient = appointment.patient.toString() === userId.toString();
    const isDoctor = appointment.doctor.toString() === userId.toString();
    if (!isPatient && !isDoctor) {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    const messages = await Message.find({ appointment: appointmentId })
      .populate('sender', 'name avatar role')
      .sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      messages,
    });
  } catch (err) {
    console.error('GetMessages Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Mark messages as read
// @route   PUT /api/chat/conversation/:appointmentId/read
// @access  Private
export const markAsRead = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const userId = req.user._id;

    await Message.updateMany(
      { appointment: appointmentId, receiver: userId, read: false },
      { read: true }
    );

    res.status(200).json({ success: true, message: 'Messages marked as read.' });
  } catch (err) {
    console.error('MarkAsRead Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Get all conversations for current user
// @route   GET /api/chat/conversations
// @access  Private
export const getMyConversations = async (req, res) => {
  try {
    const userId = req.user._id;

    const conversations = await Conversation.find({
      participants: userId,
    })
      .populate('participants', 'name avatar role speciality hospital')
      .populate({
        path: 'appointment',
        select: 'date time status',
      })
      .sort({ lastMessageTime: -1, updatedAt: -1 });

    // Also get unread count for each conversation
    const conversationsWithUnread = await Promise.all(
      conversations.map(async (conv) => {
        const unreadCount = await Message.countDocuments({
          appointment: conv.appointment._id,
          receiver: userId,
          read: false,
        });
        return {
          ...conv.toObject(),
          unreadCount,
        };
      })
    );

    res.status(200).json({
      success: true,
      conversations: conversationsWithUnread,
    });
  } catch (err) {
    console.error('GetMyConversations Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};

// @desc    Send a message (REST fallback)
// @route   POST /api/chat/conversation/:appointmentId/message
// @access  Private
export const sendMessage = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const { message, messageType, fileUrl } = req.body;
    const userId = req.user._id;

    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    const isPatient = appointment.patient.toString() === userId.toString();
    const isDoctor = appointment.doctor.toString() === userId.toString();
    if (!isPatient && !isDoctor) {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    // Determine receiver
    const receiverId = isPatient ? appointment.doctor : appointment.patient;

    const newMessage = await Message.create({
      sender: userId,
      receiver: receiverId,
      appointment: appointmentId,
      message: message || '',
      messageType: messageType || 'text',
      fileUrl: fileUrl || null,
    });

    await newMessage.populate('sender', 'name avatar role');

    // Update conversation
    let conversation = await Conversation.findOne({ appointment: appointmentId });
    if (!conversation) {
      conversation = await Conversation.create({
        participants: [appointment.patient, appointment.doctor],
        appointment: appointmentId,
      });
    }

    conversation.lastMessage = message || (messageType === 'image' ? '📷 Image' : '📎 File');
    conversation.lastMessageTime = new Date();
    conversation.lastSender = userId;
    await conversation.save();

    res.status(201).json({
      success: true,
      message: newMessage,
    });
  } catch (err) {
    console.error('SendMessage Error:', err.message);
    res.status(500).json({ success: false, message: 'Server error: ' + err.message });
  }
};
