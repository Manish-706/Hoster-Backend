const mongoose = require('mongoose');

const ReportSchema = new mongoose.Schema({
  reporterId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  reportedUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reportedPropertyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Property'
  },
  
  // Report Details
  reason: {
    type: String,
    enum: ['spam', 'inappropriate', 'fraud', 'other'],
    required: true
  },
  description: {
    type: String,
    required: [true, 'Please provide a description of the report']
  },
  
  // Status
  status: {
    type: String,
    enum: ['pending', 'reviewed', 'resolved'],
    default: 'pending'
  }
}, {
  timestamps: true
});

// Middleware to ensure either reportedUserId or reportedPropertyId is provided
ReportSchema.pre('save', function(next) {
  if (!this.reportedUserId && !this.reportedPropertyId) {
    next(new Error('Either reportedUserId or reportedPropertyId must be provided'));
  }
  if (this.reportedUserId && this.reportedPropertyId) {
    next(new Error('Cannot report both user and property in the same report'));
  }
  next();
});

// Create indexes
ReportSchema.index({ reporterId: 1 });
ReportSchema.index({ status: 1 });
ReportSchema.index({ reportedUserId: 1 });
ReportSchema.index({ reportedPropertyId: 1 });

module.exports = mongoose.model('Report', ReportSchema);