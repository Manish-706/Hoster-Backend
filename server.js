const express = require('express');
const cors = require('cors');
const connectDB = require('./config/connection');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const socket = require('socket.io');
require('dotenv').config();
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const Chat = require('./models/Chat');
const Message = require('./models/Message');

const app = express();

// Middleware
app.use(cors());
app.use(helmet()); // Security headers
app.use(compression()); // Compress responses
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev')); // Logging

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

// Connect to MongoDB
connectDB();

// Basic route
app.get('/', (req, res) => {
  res.send('Student Accommodation API is running');
});

// Mount API routes (placeholders - created later)
const authRoutes = require('./routes/authRoutes');
const propertyRoutes = require('./routes/propertyRoutes');
app.use('/api/auth', authRoutes);
app.use('/api/properties', propertyRoutes);

// Global error handler (must be after routes)
const errorHandler = require('./middleware/error');
app.use(errorHandler);

// Start server and attach socket.io
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Initialize socket.io (will be used for real-time chat)
const io = require('socket.io')(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Authenticated socket handlers with persistence
io.on('connection', async (socket) => {
  try {
    // Expect a JWT in handshake auth: { token }
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) {
      socket.emit('error', { message: 'Authentication required' });
      return socket.disconnect(true);
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      socket.emit('error', { message: 'Invalid token' });
      return socket.disconnect(true);
    }

    const userId = decoded.id;
    if (!userId) {
      socket.emit('error', { message: 'Invalid token payload' });
      return socket.disconnect(true);
    }

    // Join a personal room so we can send direct events
    socket.join(userId.toString());

    // Mark user online
    await User.findByIdAndUpdate(userId, { isOnline: true }, { new: true });
    io.emit('user-online', { userId });

    console.log('Socket connected for user:', userId, socket.id);

    // Join chat room
    socket.on('join-chat', async (chatId) => {
      try {
        socket.join(chatId);
      } catch (e) {
        console.error('join-chat error', e);
      }
    });

    // Leave chat room
    socket.on('leave-chat', (chatId) => {
      try {
        socket.leave(chatId);
      } catch (e) {
        console.error('leave-chat error', e);
      }
    });

    // Typing indicators
    socket.on('typing', ({ chatId, to }) => {
      // emit to chat room or specific user
      if (chatId) socket.to(chatId).emit('user-typing', { chatId, userId });
      else if (to) io.to(to.toString()).emit('user-typing', { chatId: null, userId });
    });

    socket.on('stop-typing', ({ chatId, to }) => {
      if (chatId) socket.to(chatId).emit('user-stop-typing', { chatId, userId });
      else if (to) io.to(to.toString()).emit('user-stop-typing', { chatId: null, userId });
    });

    // Send message - persist and emit
    socket.on('send-message', async (data) => {
      /* data = { chatId, receiverId, message, messageType, attachmentUrl } */
      try {
        const { chatId, receiverId, message, messageType = 'text', attachmentUrl } = data;
        if (!chatId || !receiverId || !message) {
          return socket.emit('error', { message: 'Missing message fields' });
        }

        const newMessage = await Message.create({
          chatId,
          senderId: userId,
          receiverId,
          message,
          messageType,
          attachmentUrl
        });

        // Update chat lastMessage and unread counts
        await Chat.findByIdAndUpdate(chatId, {
          lastMessage: { senderId: userId, message, timestamp: new Date() }
        });

        // Emit message to receiver personal room and to chat room
        io.to(receiverId.toString()).emit('message-received', newMessage);
        io.to(chatId).emit('message-received', newMessage);
      } catch (err) {
        console.error('send-message error', err);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Mark messages as read
    socket.on('mark-read', async ({ chatId, messageIds = [] }) => {
      try {
        if (!chatId || !Array.isArray(messageIds)) return;
        await Message.updateMany({ _id: { $in: messageIds }, chatId }, { isRead: true, readAt: new Date() });
        // Notify other participants in the chat
        socket.to(chatId).emit('message-read', { chatId, messageIds, readerId: userId });
      } catch (err) {
        console.error('mark-read error', err);
      }
    });

    // Disconnect handler
    socket.on('disconnect', async (reason) => {
      try {
        await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() });
        io.emit('user-offline', { userId });
        console.log('Socket disconnected for user:', userId, reason);
      } catch (err) {
        console.error('disconnect error', err);
      }
    });

  } catch (err) {
    console.error('socket connection error', err);
    socket.disconnect(true);
  }
});