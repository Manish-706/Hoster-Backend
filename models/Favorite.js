const mongoose = require('mongoose');

const FavoriteSchema = new mongoose.Schema({
  userId: {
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
  }
}, {
  timestamps: true
});

// Create compound unique index to prevent duplicate favorites
FavoriteSchema.index({ userId: 1, targetType: 1, targetId: 1 }, { unique: true });

module.exports = mongoose.model('Favorite', FavoriteSchema);