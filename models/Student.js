const mongoose = require('mongoose');

const StudentSchema = new mongoose.Schema({
    // Core Identity and Auth
    email: {
        type: String,
        required: [true, 'Email is required for registration'],
        unique: true,
        match: [/^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/, 'Please use a valid email address']
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        select: false // Always hide password hash by default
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
    
    // Student-Specific Fields for better matching/filtering (Future-Proofing)
    collegeName: {
        type: String,
        default: 'Not Specified'
    },
    preferredBudget: {
        type: Number,
        default: 10000 // Default max budget
    },
    
    // Tracking Student Activity
    bookings: [{
        // Array of references to the bookings this student has initiated
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Booking'
    }],
    
    // Role identifier (Crucial for frontend login logic)
    role: {
        type: String,
        default: 'student',
        immutable: true
    }
}, {
    timestamps: true 
});

module.exports = mongoose.model('Student', StudentSchema);