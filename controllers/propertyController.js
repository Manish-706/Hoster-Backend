const asyncHandler = require('express-async-handler');
const Property = require('../models/Property');
const User = require('../models/User');
const paginate = require('../utils/pagination');

// @desc    Create new property
// @route   POST /api/properties
// @access  Private/Host
exports.createProperty = asyncHandler(async (req, res) => {
  req.body.hostId = req.user._id;

  const property = await Property.create(req.body);

  // Increment host's propertyCount
  await User.findByIdAndUpdate(req.user._id, {
    $inc: { 'statistics.propertiesCount': 1 }
  });

  res.status(201).json({
    success: true,
    data: property
  });
});

// @desc    Get all properties with filters
// @route   GET /api/properties
// @access  Private
exports.getProperties = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, city, propertyType, minRent, maxRent, lookingFor, amenities, sort = '-createdAt' } = req.query;

  // Build query
  const query = {};

  if (city) query['location.city'] = new RegExp(city, 'i');
  if (propertyType) query.propertyType = propertyType;
  if (lookingFor) query.lookingFor = lookingFor;
  if (amenities) {
    const amenitiesList = amenities.split(',');
    query.amenities = { $all: amenitiesList };
  }
  if (minRent || maxRent) {
    query.rent = {};
    if (minRent) query.rent.$gte = Number(minRent);
    if (maxRent) query.rent.$lte = Number(maxRent);
  }

  const { skip, limit: l } = paginate(query, page, limit);

  const [properties, total] = await Promise.all([
    Property.find(query)
      .populate('hostId', 'profile.firstName profile.lastName profile.profileImage')
      .sort(sort)
      .skip(skip)
      .limit(l),
    Property.countDocuments(query)
  ]);

  const totalPages = Math.ceil(total / l);

  res.json({
    success: true,
    data: properties,
    pagination: {
      page: Number(page),
      limit: l,
      totalPages,
      total,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1
    }
  });
});

// @desc    Get single property
// @route   GET /api/properties/:propertyId
// @access  Private
exports.getProperty = asyncHandler(async (req, res) => {
  const property = await Property.findById(req.params.propertyId)
    .populate('hostId', 'profile.firstName profile.lastName profile.profileImage statistics')
    .populate('favorites', 'profile.firstName profile.lastName');

  if (!property) {
    return res.status(404).json({
      success: false,
      error: {
        message: 'Property not found',
        statusCode: 404
      }
    });
  }

  res.json({
    success: true,
    data: property
  });
});

// @desc    Update property
// @route   PUT /api/properties/:propertyId
// @access  Private/Host
exports.updateProperty = asyncHandler(async (req, res) => {
  let property = await Property.findById(req.params.propertyId);

  if (!property) {
    return res.status(404).json({
      success: false,
      error: {
        message: 'Property not found',
        statusCode: 404
      }
    });
  }

  // Make sure user is property owner
  if (property.hostId.toString() !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      error: {
        message: 'Not authorized to update this property',
        statusCode: 403
      }
    });
  }

  property = await Property.findByIdAndUpdate(req.params.propertyId, req.body, {
    new: true,
    runValidators: true
  });

  res.json({
    success: true,
    data: property
  });
});

// @desc    Delete property
// @route   DELETE /api/properties/:propertyId
// @access  Private/Host
exports.deleteProperty = asyncHandler(async (req, res) => {
  const property = await Property.findById(req.params.propertyId);

  if (!property) {
    return res.status(404).json({
      success: false,
      error: {
        message: 'Property not found',
        statusCode: 404
      }
    });
  }

  // Make sure user is property owner
  if (property.hostId.toString() !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      error: {
        message: 'Not authorized to delete this property',
        statusCode: 403
      }
    });
  }

  await property.remove();

  // Decrement host's propertyCount
  await User.findByIdAndUpdate(req.user._id, {
    $inc: { 'statistics.propertiesCount': -1 }
  });

  res.json({
    success: true,
    data: {}
  });
});

// @desc    Search properties with advanced filters
// @route   GET /api/properties/search
// @access  Private
exports.searchProperties = asyncHandler(async (req, res) => {
  const { 
    q, // text search
    city,
    propertyType,
    minRent,
    maxRent,
    lookingFor,
    amenities,
    sort = '-createdAt',
    page = 1,
    limit = 10
  } = req.query;

  const query = {};

  // Text search across multiple fields
  if (q) {
    query.$or = [
      { propertyName: new RegExp(q, 'i') },
      { description: new RegExp(q, 'i') },
      { 'location.address': new RegExp(q, 'i') },
      { 'location.landmark': new RegExp(q, 'i') }
    ];
  }

  if (city) query['location.city'] = new RegExp(city, 'i');
  if (propertyType) query.propertyType = propertyType;
  if (lookingFor) query.lookingFor = lookingFor;
  if (amenities) {
    const amenitiesList = amenities.split(',');
    query.amenities = { $all: amenitiesList };
  }
  if (minRent || maxRent) {
    query.rent = {};
    if (minRent) query.rent.$gte = Number(minRent);
    if (maxRent) query.rent.$lte = Number(maxRent);
  }

  const { skip, limit: l } = paginate(query, page, limit);

  const [properties, total] = await Promise.all([
    Property.find(query)
      .populate('hostId', 'profile.firstName profile.lastName profile.profileImage')
      .sort(sort)
      .skip(skip)
      .limit(l),
    Property.countDocuments(query)
  ]);

  const totalPages = Math.ceil(total / l);

  res.json({
    success: true,
    data: properties,
    pagination: {
      page: Number(page),
      limit: l,
      totalPages,
      total,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1
    }
  });
});

// @desc    Get nearby properties
// @route   GET /api/properties/nearby
// @access  Private
exports.getNearbyProperties = asyncHandler(async (req, res) => {
  const { latitude, longitude, radius = 5, limit = 10 } = req.query;

  if (!latitude || !longitude) {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Please provide latitude and longitude',
        statusCode: 400
      }
    });
  }

  const properties = await Property.find({
    'location.coordinates': {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [parseFloat(longitude), parseFloat(latitude)]
        },
        $maxDistance: parseInt(radius) * 1000 // Convert km to meters
      }
    }
  })
    .limit(parseInt(limit))
    .populate('hostId', 'profile.firstName profile.lastName profile.profileImage');

  res.json({
    success: true,
    data: properties
  });
});

// @desc    Get properties by host
// @route   GET /api/properties/host/:hostId
// @access  Private
exports.getHostProperties = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10 } = req.query;
  const { hostId } = req.params;

  const { skip, limit: l } = paginate(null, page, limit);

  const [properties, total] = await Promise.all([
    Property.find({ hostId })
      .populate('hostId', 'profile.firstName profile.lastName profile.profileImage')
      .sort('-createdAt')
      .skip(skip)
      .limit(l),
    Property.countDocuments({ hostId })
  ]);

  const totalPages = Math.ceil(total / l);

  res.json({
    success: true,
    data: properties,
    pagination: {
      page: Number(page),
      limit: l,
      totalPages,
      total,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1
    }
  });
});

// @desc    Add property images
// @route   POST /api/properties/:propertyId/images
// @access  Private/Host
exports.addPropertyImages = asyncHandler(async (req, res) => {
  const property = await Property.findById(req.params.propertyId);

  if (!property) {
    return res.status(404).json({
      success: false,
      error: {
        message: 'Property not found',
        statusCode: 404
      }
    });
  }

  // Check ownership
  if (property.hostId.toString() !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      error: {
        message: 'Not authorized to update this property',
        statusCode: 403
      }
    });
  }

  // Add new images (URLs should be provided in req.body.images array)
  const { images } = req.body;
  if (!images || !Array.isArray(images)) {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Please provide images array',
        statusCode: 400
      }
    });
  }

  // Validate max images limit
  if (property.images.length + images.length > 10) {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Maximum 10 images allowed per property',
        statusCode: 400
      }
    });
  }

  property.images.push(...images);
  await property.save();

  res.json({
    success: true,
    data: property
  });
});

// @desc    Delete property image
// @route   DELETE /api/properties/:propertyId/images/:imageId
// @access  Private/Host
exports.deletePropertyImage = asyncHandler(async (req, res) => {
  const property = await Property.findById(req.params.propertyId);

  if (!property) {
    return res.status(404).json({
      success: false,
      error: {
        message: 'Property not found',
        statusCode: 404
      }
    });
  }

  // Check ownership
  if (property.hostId.toString() !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      error: {
        message: 'Not authorized to update this property',
        statusCode: 403
      }
    });
  }

  // Remove image URL from array
  property.images = property.images.filter(img => img !== req.params.imageId);
  await property.save();

  res.json({
    success: true,
    data: property
  });
});

// @desc    Increment property view count
// @route   POST /api/properties/:propertyId/view
// @access  Private
exports.incrementView = asyncHandler(async (req, res) => {
  const property = await Property.findByIdAndUpdate(
    req.params.propertyId,
    { $inc: { views: 1 } },
    { new: true }
  );

  if (!property) {
    return res.status(404).json({
      success: false,
      error: {
        message: 'Property not found',
        statusCode: 404
      }
    });
  }

  // Increment host's viewCount
  await User.findByIdAndUpdate(property.hostId, {
    $inc: { 'statistics.viewsCount': 1 }
  });

  res.json({
    success: true,
    data: { views: property.views }
  });
});

// @desc    Mark property as occupied/available
// @route   POST /api/properties/:propertyId/occupied
// @access  Private/Host
exports.markOccupied = asyncHandler(async (req, res) => {
  const { isOccupied } = req.body;

  const property = await Property.findById(req.params.propertyId);

  if (!property) {
    return res.status(404).json({
      success: false,
      error: {
        message: 'Property not found',
        statusCode: 404
      }
    });
  }

  // Check ownership
  if (property.hostId.toString() !== req.user._id.toString()) {
    return res.status(403).json({
      success: false,
      error: {
        message: 'Not authorized to update this property',
        statusCode: 403
      }
    });
  }

  property.isOccupied = isOccupied;
  property.isAvailable = !isOccupied;
  await property.save();

  res.json({
    success: true,
    data: property
  });
});