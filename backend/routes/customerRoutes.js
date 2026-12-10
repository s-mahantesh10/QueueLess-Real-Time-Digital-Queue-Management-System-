const express = require('express');
const router = express.Router();
const {
  getCustomerDashboard,
  bookToken,
  cancelToken,
  getBookingHistory,
  getTokenDetails,
  getProfile,
  updateProfile,
  changePassword,
  uploadAvatar,
} = require('../controllers/customerController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { uploadImage } = require('../utils/uploadMiddleware');

router.use(protect);
router.use(authorize('customer', 'admin'));

router.get('/dashboard', getCustomerDashboard);
router.post('/book-token', bookToken);
router.post('/cancel-token/:id', cancelToken);
router.get('/history', getBookingHistory);
router.get('/token/:id', getTokenDetails);

// Profile management
router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.put('/change-password', changePassword);
router.post('/avatar', uploadImage.single('avatar'), uploadAvatar);

module.exports = router;
