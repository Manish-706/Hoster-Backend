const mongoose = require('mongoose');

const BookingSchema = new mongoose.Schema({
    // Link to the Student who initiated the booking
    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student', // ***CHANGED: Now references the Student model***
        required: true
    },
    
    // Link to the Property being booked
    property: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Property',
        required: true
    },
    
    // Booking Status Tracking
    status: {
        type: String,
        enum: ['pending_owner_review', 'owner_confirmed', 'student_viewing', 'closed_success', 'closed_cancelled'],
        default: 'pending_owner_review'
    },
    
    // Requested Dates
    moveInDate: {
        type: Date,
        required: true
    },
    confirmationDate: {
        type: Date
    },
    
    // Student's initial message
    message: {
        type: String,
        maxlength: 500
    }
    
}, {
    timestamps: true
});

module.exports = mongoose.model('Booking', BookingSchema);