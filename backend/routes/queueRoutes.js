const express = require('express');
const router = express.Router();
const {
  getLiveQueueForCentre,
  callNextCustomer,
  startServing,
  markServed,
  skipCustomer,
  cancelTokenByProvider,
  verifyQRCode,
  toggleCounterStatus,
  getPublicDisplayData,
} = require('../controllers/queueController');
const {
  protect,
  authorize,
  requireApprovedProvider,
} = require('../middleware/authMiddleware');

// Public route for waiting room display TV monitors
router.get('/display/:centreId', getPublicDisplayData);

// Protected provider / counter staff routes
router.use(protect);
router.use(authorize('service_provider', 'admin'));
router.use(requireApprovedProvider);

router.get('/centre/:centreId', getLiveQueueForCentre);
router.post('/call-next', callNextCustomer);
router.post('/start-serving/:tokenId', startServing);
router.post('/complete/:tokenId', markServed);
router.post('/skip/:tokenId', skipCustomer);
router.post('/cancel/:tokenId', cancelTokenByProvider);
router.post('/verify-qr', verifyQRCode);
router.put('/counter/:counterId/status', toggleCounterStatus);

module.exports = router;
