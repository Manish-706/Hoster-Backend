const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const UserSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Please add an email'],
    unique: true,
    match: [
      /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
      'Please add a valid email'
    ]
  },
  password: {
    type: String,
    required: [true, 'Please add a password'],
    minlength: 6,
    select: false
  },
  role: {
    type: String,
    enum: ['seeker', 'host'],
    required: true
  },
  
  // Profile Information
  profile: {
    firstName: {
      type: String,
      required: [true, 'Please add a first name']
    },
    lastName: String,
    profileImage: String,
    phoneNumber: {
      type: String,
      match: [/^(\+91[\-\s]?)?[0]?(91)?[789]\d{9}$/, 'Please add a valid Indian phone number']
    },
    dateOfBirth: Date,
    age: Number,
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other']
    },
    
    // Professional Information
    occupation: String,
    company: String,
    
    // Personal Details
    bio: String,
    hobbies: [String],
    preferences: [String],
    
    // Address
    address: {
      street: String,
      city: String,
      state: String,
      pincode: String,
      coordinates: {
        latitude: Number,
        longitude: Number
      }
    }
  },
  
  // Account Status
  isVerified: {
    type: Boolean,
    default: false
  },
  isOnline: {
    type: Boolean,
    default: false
  },
  lastSeen: Date,
  
  // Statistics (for hosts)
  statistics: {
    propertiesCount: {
      type: Number,
      default: 0
    },
    rating: {
      type: Number,
      default: 0
    },
    reviewsCount: {
      type: Number,
      default: 0
    },
    viewsCount: {
      type: Number,
      default: 0
    }
  },

  // Reset password token
  resetPasswordToken: String,
  resetPasswordExpire: Date,
  
  // Email verification token
  verificationToken: String,
  verificationExpire: Date,

  memberSince: {
    type: Date,
    default: Date.now
  }
  ,
  // Refresh tokens for rotating refresh token strategy
  refreshTokens: [
    {
      token: String,
      expiresAt: Date
    }
  ]
}, {
  timestamps: true
});

// Encrypt password using bcrypt
UserSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    next();
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Sign JWT and return
UserSchema.methods.getSignedJwtToken = function() {
  return jwt.sign({ id: this._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE
  });
};

// Match user entered password to hashed password in database
UserSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Generate and hash password token
UserSchema.methods.getResetPasswordToken = function() {
  // Generate token
  const resetToken = crypto.randomBytes(20).toString('hex');

  // Hash token and set to resetPasswordToken field
  this.resetPasswordToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');

  // Set expire
  this.resetPasswordExpire = Date.now() + 10 * 60 * 1000;

  return resetToken;
};

// Generate email verification token
UserSchema.methods.getEmailVerificationToken = function() {
  // Generate token
  const verificationToken = crypto.randomBytes(20).toString('hex');

  // Hash token and set to verificationToken field
  this.verificationToken = crypto
    .createHash('sha256')
    .update(verificationToken)
    .digest('hex');

  // Set expire
  this.verificationExpire = Date.now() + 24 * 60 * 60 * 1000; // 24 hours

  return verificationToken;
};

// Create indexes
UserSchema.index({ email: 1 });
UserSchema.index({ 'profile.phoneNumber': 1 });
UserSchema.index({ role: 1 });

module.exports = mongoose.model('User', UserSchema);