const express = require('express');
const router = express.Router();
const {
  getProviderProfile,
  updateProviderProfile,
  uploadLogo,
  getProviderCentres,
  createServiceCentre,
  updateServiceCentre,
  getProviderServices,
  createService,
  updateService,
  getProviderCounters,
  createCounter,
  updateCounter,
  getProviderStats,
} = require('../controllers/providerController');
const {
  protect,
  authorize,
  requireApprovedProvider,
} = require('../middleware/authMiddleware');
const { uploadLogo: uploadLogoMiddleware } = require('../utils/uploadMiddleware');

router.use(protect);
router.use(authorize('service_provider', 'admin'));

// Profile routes (accessible while pending)
router.get('/profile', getProviderProfile);
router.put('/profile', updateProviderProfile);
router.post('/upload-logo', uploadLogoMiddleware.single('logo'), uploadLogo);

// Operational routes (strictly require approved status)
router.get('/centres', requireApprovedProvider, getProviderCentres);
router.post('/centres', requireApprovedProvider, createServiceCentre);
router.put('/centres/:id', requireApprovedProvider, updateServiceCentre);

router.get('/services', requireApprovedProvider, getProviderServices);
router.post('/services', requireApprovedProvider, createService);
router.put('/services/:id', requireApprovedProvider, updateService);

router.get('/counters', requireApprovedProvider, getProviderCounters);
router.post('/counters', requireApprovedProvider, createCounter);
router.put('/counters/:id', requireApprovedProvider, updateCounter);

router.get('/stats', requireApprovedProvider, getProviderStats);

module.exports = router;
