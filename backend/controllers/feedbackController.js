const { Feedback, Token, ServiceCentre } = require('../models');

// @desc    Submit rating and feedback for completed token
// @route   POST /api/feedback
// @access  Private (Customer)
exports.submitFeedback = async (req, res, next) => {
  try {
    const { tokenId, rating, comment } = req.body;
    const userId = req.user._id;

    if (!tokenId || !rating) {
      return res.status(400).json({
        success: false,
        message: 'Token ID and rating (1-5) are required.',
      });
    }

    const token = await Token.findOne({ _id: tokenId, user: userId });
    if (!token) {
      return res.status(404).json({
        success: false,
        message: 'Token not found or does not belong to you.',
      });
    }

    if (token.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Feedback can only be submitted for completed services.',
      });
    }

    const existingFeedback = await Feedback.findOne({ token: tokenId });
    if (existingFeedback) {
      return res.status(400).json({
        success: false,
        message: 'Feedback has already been submitted for this token.',
      });
    }

    const feedback = await Feedback.create({
      user: userId,
      serviceCentre: token.serviceCentre,
      service: token.service,
      token: token._id,
      rating: Number(rating),
      comment: comment || '',
    });

    // Recalculate average rating for service centre
    const stats = await Feedback.aggregate([
      { $match: { serviceCentre: token.serviceCentre } },
      {
        $group: {
          _id: '$serviceCentre',
          avgRating: { $avg: '$rating' },
          count: { $sum: 1 },
        },
      },
    ]);

    if (stats.length > 0) {
      await ServiceCentre.findByIdAndUpdate(token.serviceCentre, {
        averageRating: Number(stats[0].avgRating.toFixed(1)),
        totalReviews: stats[0].count,
      });
    }

    res.status(201).json({
      success: true,
      message: 'Thank you for your valuable feedback!',
      data: feedback,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get feedbacks for a service centre
// @route   GET /api/feedback/centre/:centreId
// @access  Public
exports.getCentreFeedbacks = async (req, res, next) => {
  try {
    const { centreId } = req.params;
    const feedbacks = await Feedback.find({ serviceCentre: centreId })
      .populate('user', 'name')
      .populate('service', 'name')
      .sort({ createdAt: -1 })
      .limit(20);

    res.status(200).json({
      success: true,
      count: feedbacks.length,
      data: feedbacks,
    });
  } catch (error) {
    next(error);
  }
};
