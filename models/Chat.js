const mongoose = require('mongoose');

const ChatSchema = new mongoose.Schema({
  participants: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }],
  
  // Last Message Info
  lastMessage: {
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    message: String,
    timestamp: Date
  },
  
  // Unread Counts for each participant
  unreadCount: {
    type: Map,
    of: Number,
    default: new Map()
  },
  
  // Status
  isActive: {
    type: Boolean,
    default: true
  },
  isBlocked: {
    type: Boolean,
    default: false
  },
  blockedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Ensure exactly 2 participants
ChatSchema.pre('save', function(next) {
  if (this.participants.length !== 2) {
    next(new Error('Chat must have exactly 2 participants'));
  }
  next();
});

// Create indexes
ChatSchema.index({ participants: 1 });
ChatSchema.index({ 'lastMessage.timestamp': -1 });

module.exports = mongoose.model('Chat', ChatSchema);