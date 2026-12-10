const express = require('express');
const router = express.Router();
const {
  getAdminDashboard,
  getAllProviders,
  updateProviderApprovalStatus,
  getAllCustomers,
  updateUserStatus,
  getAllFeedback,
  getSystemReports,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);
router.use(authorize('admin'));

router.get('/dashboard', getAdminDashboard);
router.get('/providers', getAllProviders);
router.put('/providers/:id/status', updateProviderApprovalStatus);
router.get('/customers', getAllCustomers);
router.put('/users/:id/status', updateUserStatus);
router.get('/feedback', getAllFeedback);
router.get('/reports', getSystemReports);

module.exports = router;
