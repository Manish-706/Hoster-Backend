const mongoose = require('mongoose');

const OwnerSchema = new mongoose.Schema({
    // Core Identity and Auth (Same as Student for consistency)
    email: {
        type: String,
        required: [true, 'Email is required for registration'],
        unique: true,
        match: [/^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/, 'Please use a valid email address']
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        select: false
    },
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true
    },
    phoneNumber: {
        type: String,
        required: [true, 'Phone number is required']
    },

    // Owner-Specific Fields for platform integrity and trust
    businessName: {
        type: String,
        default: 'Individual Owner'
    },
    isVerified: {
        type: Boolean,
        default: false // Requires platform admin verification later
    },
    
    // Relationship: One-to-Many link to properties
    properties: [{
        // Array of references to the properties owned by this user
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Property' // This links to the Property model
    }],
    
    // Role identifier
    role: {
        type: String,
        default: 'owner',
        immutable: true
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Owner', OwnerSchema);
