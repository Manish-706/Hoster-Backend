const asyncHandler = require('express-async-handler');
const Chat = require('../models/Chat');
const Message = require('../models/Message');
const User = require('../models/User');
const paginate = require('../utils/pagination');

// @desc Create or return existing chat between two users
// @route POST /api/chats
// @access Private
exports.createChat = asyncHandler(async (req, res) => {
  const userId = req.user._id.toString();
  const { participantId } = req.body;

  if (!participantId) {
    return res.status(400).json({ success: false, error: { message: 'participantId is required' } });
  }
  if (participantId === userId) {
    return res.status(400).json({ success: false, error: { message: 'Cannot create chat with yourself' } });
  }

  // Check existing chat
  let chat = await Chat.findOne({ participants: { $all: [userId, participantId] } });
  if (chat) {
    return res.status(200).json({ success: true, data: chat });
  }

  // Create new chat with unread counts initialized
  const unreadObj = {};
  unreadObj[userId] = 0;
  unreadObj[participantId] = 0;

  chat = await Chat.create({ participants: [userId, participantId], unreadCount: unreadObj });

  res.status(201).json({ success: true, data: chat });
});

// @desc Get all chats for user
// @route GET /api/chats
// @access Private
exports.getUserChats = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const chats = await Chat.find({ participants: userId })
    .sort({ updatedAt: -1 })
    .populate('participants', 'profile.firstName profile.lastName profile.profileImage');

  res.json({ success: true, data: chats });
});

// @desc Get chat details
// @route GET /api/chats/:chatId
// @access Private
exports.getChatDetails = asyncHandler(async (req, res) => {
  const { chatId } = req.params;

  const chat = await Chat.findById(chatId).populate('participants', 'profile.firstName profile.lastName profile.profileImage');
  if (!chat) return res.status(404).json({ success: false, error: { message: 'Chat not found' } });

  res.json({ success: true, data: chat });
});

// @desc Delete chat (participant can delete)
// @route DELETE /api/chats/:chatId
// @access Private
exports.deleteChat = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const userId = req.user._id.toString();

  const chat = await Chat.findById(chatId);
  if (!chat) return res.status(404).json({ success: false, error: { message: 'Chat not found' } });

  if (!chat.participants.map(p => p.toString()).includes(userId)) {
    return res.status(403).json({ success: false, error: { message: 'Not authorized' } });
  }

  await Chat.findByIdAndDelete(chatId);
  // Optionally delete messages
  await Message.deleteMany({ chatId });

  res.json({ success: true, message: 'Chat deleted' });
});

// @desc Block/unblock chat (toggle)
// @route POST /api/chats/:chatId/block
// @access Private
exports.blockChat = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const { action } = req.body; // 'block' or 'unblock'
  const userId = req.user._id.toString();

  const chat = await Chat.findById(chatId);
  if (!chat) return res.status(404).json({ success: false, error: { message: 'Chat not found' } });

  if (!chat.participants.map(p => p.toString()).includes(userId)) {
    return res.status(403).json({ success: false, error: { message: 'Not authorized' } });
  }

  if (action === 'block') {
    chat.isBlocked = true;
    chat.blockedBy = userId;
  } else {
    chat.isBlocked = false;
    chat.blockedBy = null;
  }
  await chat.save();

  res.json({ success: true, data: chat });
});

// @desc Get chat messages with pagination
// @route GET /api/chats/:chatId/messages
// @access Private
exports.getChatMessages = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const page = req.query.page || 1;
  const limit = req.query.limit || 20;

  const { skip, limit: l, page: p } = paginate(null, page, limit);

  const [messages, totalResults] = await Promise.all([
    Message.find({ chatId }).sort({ createdAt: -1 }).skip(skip).limit(l),
    Message.countDocuments({ chatId })
  ]);

  const totalPages = Math.ceil(totalResults / l) || 1;

  res.json({
    success: true,
    data: messages,
    pagination: {
      page: p,
      limit: l,
      totalPages,
      totalResults,
      hasNextPage: p < totalPages,
      hasPrevPage: p > 1
    }
  });
});

// @desc Send message via REST fallback
// @route POST /api/chats/:chatId/messages
// @access Private
exports.sendMessage = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const { message, messageType = 'text', attachmentUrl } = req.body;
  const senderId = req.user._id.toString();

  if (!message) return res.status(400).json({ success: false, error: { message: 'Message is required' } });

  const chat = await Chat.findById(chatId);
  if (!chat) return res.status(404).json({ success: false, error: { message: 'Chat not found' } });

  // Determine receiver
  const participants = chat.participants.map(p => p.toString());
  const receiverId = participants.find(p => p !== senderId);
  if (!receiverId) return res.status(400).json({ success: false, error: { message: 'Invalid chat participants' } });

  const newMessage = await Message.create({ chatId, senderId, receiverId, message, messageType, attachmentUrl });

  // Update chat lastMessage and increment unread count for receiver
  const update = {
    lastMessage: { senderId, message, timestamp: new Date() }
  };
  const inc = {};
  inc[`unreadCount.${receiverId}`] = 1;

  await Chat.findByIdAndUpdate(chatId, { $set: update, $inc: inc }, { new: true });

  res.status(201).json({ success: true, data: newMessage });
});

// @desc Mark messages read and reset unread count for reader
// @route PUT /api/chats/:chatId/messages/read
// @access Private
exports.markMessagesRead = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const { messageIds } = req.body; // array of message ids
  const userId = req.user._id.toString();

  if (!Array.isArray(messageIds) || messageIds.length === 0) {
    return res.status(400).json({ success: false, error: { message: 'messageIds array required' } });
  }

  await Message.updateMany({ _id: { $in: messageIds }, chatId }, { isRead: true, readAt: new Date() });

  // Reset unreadCounter for this user in the chat
  const setObj = {};
  setObj[`unreadCount.${userId}`] = 0;
  await Chat.findByIdAndUpdate(chatId, { $set: setObj });

  res.json({ success: true, message: 'Messages marked as read' });
});

// @desc Get total unread count across all chats for the user
// @route GET /api/chats/unread-count/total
// @access Private
exports.getTotalUnreadCount = asyncHandler(async (req, res) => {
  const userId = req.user._id.toString();

  const chats = await Chat.find({ participants: userId }).select('unreadCount');

  let total = 0;
  for (const c of chats) {
    const map = c.unreadCount || {};
    const val = map.get ? map.get(userId) : map[userId];
    total += parseInt(val || 0, 10);
  }

  res.json({ success: true, data: { totalUnread: total } });
});
