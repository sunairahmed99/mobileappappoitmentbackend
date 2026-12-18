import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { Message, Conversation } from './Models/chatModel.js';
import Appointment from './Models/appointmentModel.js';

let io;

const onlineUsers = new Map(); // userId -> Set<socketId>

export const setupSocket = (server, { beforeAuthenticate } = {}) => {
  io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  // Authentication middleware
  io.use((socket, next) => {
    try {
      if (beforeAuthenticate) {
        Promise.resolve(beforeAuthenticate()).then(() => authenticateSocket(socket, next)).catch(() => next(new Error('Service unavailable')));
        return;
      }
      authenticateSocket(socket, next);
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  const authenticateSocket = (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }

      const jwtSecret = (process.env.jwtkey || '').replace(/^["']|["']$/g, '');
      const decoded = jwt.verify(token, jwtSecret);
      socket.userId = decoded.id;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  };

  io.on('connection', (socket) => {
    const userId = socket.userId;
    console.log(`User connected: ${userId} (socket: ${socket.id})`);

    // Track online users
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    // Join a personal room for direct messaging
    socket.join(`user:${userId}`);

    // Join appointment rooms for all their appointments
    socket.on('join-appointment', async (appointmentId) => {
      try {
        const appointment = await Appointment.findById(appointmentId);
        if (!appointment) return;

        const isPatient = appointment.patient.toString() === userId;
        const isDoctor = appointment.doctor.toString() === userId;

        if (isPatient || isDoctor) {
          socket.join(`appointment:${appointmentId}`);
          console.log(`User ${userId} joined appointment room: ${appointmentId}`);
        }
      } catch (err) {
        console.error('Join appointment error:', err);
      }
    });

    // Leave appointment room
    socket.on('leave-appointment', (appointmentId) => {
      socket.leave(`appointment:${appointmentId}`);
    });

    // Handle sending messages
    socket.on('send-message', async (data) => {
      try {
        const { appointmentId, message, messageType, fileUrl } = data;

        const appointment = await Appointment.findById(appointmentId);
        if (!appointment) {
          socket.emit('error', { message: 'Appointment not found' });
          return;
        }

        const isPatient = appointment.patient.toString() === userId;
        const isDoctor = appointment.doctor.toString() === userId;

        if (!isPatient && !isDoctor) {
          socket.emit('error', { message: 'Not authorized' });
          return;
        }

        const receiverId = isPatient ? appointment.doctor : appointment.patient;

        // Save message to DB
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

        // Emit to the appointment room (both patient and doctor)
        io.to(`appointment:${appointmentId}`).emit('new-message', newMessage);

        // Also emit to the receiver's personal room for notifications
        io.to(`user:${receiverId}`).emit('message-notification', {
          appointmentId,
          conversationId: conversation._id,
          message: newMessage,
          unreadCount: await Message.countDocuments({
            appointment: appointmentId,
            receiver: receiverId,
            read: false,
          }),
        });

        // Send online status
        const isReceiverOnline = onlineUsers.has(receiverId.toString());
        io.to(`user:${userId}`).emit('user-online-status', {
          userId: receiverId,
          online: isReceiverOnline,
        });
      } catch (err) {
        console.error('Send message error:', err);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Handle typing indicators
    socket.on('typing-start', ({ appointmentId }) => {
      socket.to(`appointment:${appointmentId}`).emit('typing-start', {
        userId,
        appointmentId,
      });
    });

    socket.on('typing-stop', ({ appointmentId }) => {
      socket.to(`appointment:${appointmentId}`).emit('typing-stop', {
        userId,
        appointmentId,
      });
    });

    // Mark messages as read
    socket.on('mark-read', async ({ appointmentId }) => {
      try {
        await Message.updateMany(
          { appointment: appointmentId, receiver: userId, read: false },
          { read: true }
        );

        io.to(`appointment:${appointmentId}`).emit('messages-read', {
          userId,
          appointmentId,
        });
      } catch (err) {
        console.error('Mark read error:', err);
      }
    });

    // Video call signaling — emit to BOTH user room AND appointment room
    socket.on('video-call-offer', ({ appointmentId, offer, receiverId }) => {
      const apptRoom = `appointment:${appointmentId}`;
      console.log(`\n📞 VIDEO CALL OFFER from ${userId} → receiver ${receiverId}`);
      console.log(`   → user:${receiverId} room has ${io.sockets.adapter.rooms?.get(`user:${receiverId}`)?.size || 0} sockets`);
      console.log(`   → ${apptRoom} room has ${io.sockets.adapter.rooms?.get(apptRoom)?.size || 0} sockets`);
      socket.to(`user:${receiverId}`).emit('video-call-offer', {
        appointmentId,
        offer,
        callerId: userId,
      });
      // Also emit to appointment room as backup
      socket.to(apptRoom).emit('video-call-offer', {
        appointmentId,
        offer,
        callerId: userId,
      });
    });

    socket.on('video-call-answer', ({ appointmentId, answer, receiverId }) => {
      const apptRoom = `appointment:${appointmentId}`;
      socket.to(`user:${receiverId}`).emit('video-call-answer', {
        appointmentId,
        answer,
        callerId: userId,
      });
      socket.to(apptRoom).emit('video-call-answer', {
        appointmentId,
        answer,
        callerId: userId,
      });
    });

    socket.on('ice-candidate', ({ appointmentId, candidate, receiverId }) => {
      const apptRoom = `appointment:${appointmentId}`;
      socket.to(`user:${receiverId}`).emit('ice-candidate', {
        appointmentId,
        candidate,
        callerId: userId,
      });
      socket.to(apptRoom).emit('ice-candidate', {
        appointmentId,
        candidate,
        callerId: userId,
      });
    });

    socket.on('end-call', ({ appointmentId, receiverId }) => {
      const apptRoom = `appointment:${appointmentId}`;
      socket.to(`user:${receiverId}`).emit('call-ended', {
        appointmentId,
        callerId: userId,
      });
      socket.to(apptRoom).emit('call-ended', {
        appointmentId,
        callerId: userId,
      });
    });

    // Answerer joined → tell the caller to re-send offer if needed
    socket.on('answerer-joined', ({ appointmentId, callerId }) => {
      socket.to(`user:${callerId}`).emit('answerer-joined', {
        appointmentId,
        answererId: userId,
      });
    });

    // Handle disconnection
    socket.on('disconnect', () => {
      console.log(`User disconnected: ${userId} (socket: ${socket.id})`);

      if (onlineUsers.has(userId)) {
        const sockets = onlineUsers.get(userId);
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
          // Notify others that user went offline
          io.emit('user-offline', { userId });
        }
      }
    });
  });

  return io;
};

export const getIO = () => io;
export const getOnlineUsers = () => onlineUsers;
