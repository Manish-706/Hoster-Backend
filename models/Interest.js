const mongoose = require('mongoose');

const InterestSchema = new mongoose.Schema({
  seekerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  targetType: {
    type: String,
    enum: ['property', 'roommate'],
    required: true
  },
  targetId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    // The ref will be dynamically set based on targetType
    refPath: 'targetType'
  },
  
  // Status
  status: {
    type: String,
    enum: ['pending', 'accepted', 'rejected'],
    default: 'pending'
  },
  
  // Message
  message: String
}, {
  timestamps: true
});

// Create indexes
InterestSchema.index({ seekerId: 1, targetId: 1 }, { unique: true });
InterestSchema.index({ status: 1 });

module.exports = mongoose.model('Interest', InterestSchema);