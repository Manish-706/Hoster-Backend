const express = require('express');
const router = express.Router();
const propertyController = require('../controllers/propertyController');
const { protect, authorize } = require('../middleware/auth');

// All routes protected and some limited to 'host' role
router.use(protect);

// Public routes (still need auth)
router.get('/', propertyController.getProperties);
router.get('/search', propertyController.searchProperties);
router.get('/nearby', propertyController.getNearbyProperties);
router.get('/:propertyId', propertyController.getProperty);
router.post('/:propertyId/view', propertyController.incrementView);

// Host only routes
router.post('/', authorize('host'), propertyController.createProperty);
router.put('/:propertyId', authorize('host'), propertyController.updateProperty);
router.delete('/:propertyId', authorize('host'), propertyController.deleteProperty);
router.post('/:propertyId/images', authorize('host'), propertyController.addPropertyImages);
router.delete('/:propertyId/images/:imageId', authorize('host'), propertyController.deletePropertyImage);
router.post('/:propertyId/occupied', authorize('host'), propertyController.markOccupied);

// Host properties
router.get('/host/:hostId', propertyController.getHostProperties);

module.exports = router;