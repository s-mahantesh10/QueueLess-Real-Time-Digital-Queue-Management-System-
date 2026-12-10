const express = require('express');
const router = express.Router();
const {
  submitFeedback,
  getCentreFeedbacks,
} = require('../controllers/feedbackController');
const { protect } = require('../middleware/authMiddleware');

router.get('/centre/:centreId', getCentreFeedbacks);
router.post('/', protect, submitFeedback);

module.exports = router;
