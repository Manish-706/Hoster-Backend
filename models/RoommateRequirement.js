const mongoose = require('mongoose');

const RoommateRequirementSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Property Details
  location: {
    address: {
      type: String,
      required: true
    },
    city: {
      type: String,
      required: true
    },
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  
  rentPerPerson: {
    type: Number,
    required: true,
    min: [0, 'Rent cannot be negative']
  },
  images: [{
    type: String,
    validate: [arrayLimit, '{PATH} exceeds the limit of 3']
  }],
  lookingFor: {
    type: String,
    enum: ['Male', 'Female', 'Any'],
    required: true
  },
  
  // Property Features
  amenities: [String],
  highlights: [String],
  description: String,
  
  // Availability
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Validation function for images array
function arrayLimit(val) {
  return val.length <= 3;
}

// Create indexes
RoommateRequirementSchema.index({ 'location.city': 1 });
RoommateRequirementSchema.index({ rentPerPerson: 1 });
RoommateRequirementSchema.index({ lookingFor: 1 });
RoommateRequirementSchema.index({ userId: 1 });

module.exports = mongoose.model('RoommateRequirement', RoommateRequirementSchema);