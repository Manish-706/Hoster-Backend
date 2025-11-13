const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const chatController = require('../controllers/chatController');

// Create new chat or return existing between two users
router.post('/', protect, chatController.createChat);

// Get all chats for current user
router.get('/', protect, chatController.getUserChats);

// Get chat details
router.get('/:chatId', protect, chatController.getChatDetails);

// Delete chat
router.delete('/:chatId', protect, chatController.deleteChat);

// Block/unblock chat
router.post('/:chatId/block', protect, chatController.blockChat);

// Get chat messages (pagination)
router.get('/:chatId/messages', protect, chatController.getChatMessages);

// Send message via REST (fallback to socket)
router.post('/:chatId/messages', protect, chatController.sendMessage);

// Mark messages read
router.put('/:chatId/messages/read', protect, chatController.markMessagesRead);

// Get total unread count for user
router.get('/unread-count/total', protect, chatController.getTotalUnreadCount);

module.exports = router;
