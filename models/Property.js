const mongoose = require('mongoose');

const PropertySchema = new mongoose.Schema({
    // 1. Owner Reference (Mandatory link to the room provider)
    owner: {
        // This stores the unique ID of the Owner document
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Owner', // ***Crucial: Links to the Owner model***
        required: [true, 'Property must be linked to an Owner']
    },
    
    // 2. Listing Details
    title: {
        type: String,
        required: [true, 'Please add a descriptive title for the listing'],
        trim: true,
        maxlength: [100, 'Title cannot be more than 100 characters']
    },
    description: {
        type: String,
        required: [true, 'Please add a detailed description of the property'],
        maxlength: [1000, 'Description cannot be more than 1000 characters']
    },
    propertyType: {
        type: String,
        enum: ['PG', 'Shared Flat', 'Private Room', 'Hostel'],
        required: true,
        default: 'Private Room'
    },

    // 3. Pricing and Financials
    price: {
        type: Number, // Monthly rental price
        required: [true, 'Please add a monthly rental price'],
        min: [1000, 'Price must be at least 1000']
    },
    deposit: {
        type: Number,
        default: 0
    },
    
    // 4. Location Details (Optimized for search/proximity)
    location: {
        address: { type: String, required: true },
        city: { type: String, required: true },
        pincode: { type: String },
        // GeoJSON for advanced geospatial queries (e.g., "show properties within 5km of college X")
        coordinates: {
            type: [Number], // [longitude, latitude]
            index: '2dsphere' 
        }
    },
    
    // 5. Media & Amenities (Filters for students)
    images: [{ type: String }], // Array of image URLs (uploaded externally)
    amenities: [String], // e.g., ['Wi-Fi', 'AC', 'Food Included', '24/7 Water']
    
    // 6. Tenant-Student Feedback
    averageRating: { 
        type: Number, 
        default: 0,
        min: 0,
        max: 5
    },
    reviewsCount: { 
        type: Number, 
        default: 0 
    },
    
    // 7. Availability
    isAvailable: { 
        type: Boolean, 
        default: true 
    }

}, {
    timestamps: true // Automatically add createdAt and updatedAt
});

module.exports = mongoose.model('Property', PropertySchema);
