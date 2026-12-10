const {
  User,
  ServiceProvider,
  ServiceCentre,
  Service,
  Token,
  Feedback,
  Notification,
} = require('../models');
const { getTodayDateString } = require('../services/queueService');
const { emitUserNotification } = require('../sockets/queueSocket');

// @desc    Get master admin dashboard analytics & summary stats
// @route   GET /api/admin/dashboard
// @access  Private (Admin)
exports.getAdminDashboard = async (req, res, next) => {
  try {
    const today = getTodayDateString();

    const [
      totalCustomers,
      totalProviders,
      pendingProviders,
      approvedProviders,
      totalCentres,
      totalTokensAllTime,
      todayTokens,
      todayCompleted,
      totalFeedbacks,
    ] = await Promise.all([
      User.countDocuments({ role: 'customer' }),
      ServiceProvider.countDocuments(),
      ServiceProvider.countDocuments({ approvalStatus: 'pending' }),
      ServiceProvider.countDocuments({ approvalStatus: 'approved' }),
      ServiceCentre.countDocuments(),
      Token.countDocuments(),
      Token.countDocuments({ dateString: today }),
      Token.countDocuments({ dateString: today, status: 'completed' }),
      Feedback.countDocuments(),
    ]);

    // Average system-wide rating
    const ratingAggregate = await Feedback.aggregate([
      { $group: { _id: null, avgRating: { $avg: '$rating' } } },
    ]);
    const avgRating = ratingAggregate[0]
      ? Number(ratingAggregate[0].avgRating.toFixed(1))
      : 5.0;

    // Recent registered providers waiting for review
    const pendingProviderList = await ServiceProvider.find({
      approvalStatus: 'pending',
    })
      .populate('user', 'name email createdAt phoneNumber')
      .sort({ createdAt: -1 })
      .limit(5);

    // Recent tokens across all centres
    const recentTokens = await Token.find()
      .populate('serviceCentre', 'name category')
      .populate('service', 'name')
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .limit(8);

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalCustomers,
          totalProviders,
          pendingProviders,
          approvedProviders,
          totalCentres,
          totalTokensAllTime,
          todayTokens,
          todayCompleted,
          totalFeedbacks,
          avgRating,
        },
        pendingProviderList,
        recentTokens,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all service providers with filters (pending, approved, rejected, suspended)
// @route   GET /api/admin/providers
// @access  Private (Admin)
exports.getAllProviders = async (req, res, next) => {
  try {
    const { status, search, page = 1, limit = 20 } = req.query;

    const query = {};
    if (status && status !== 'all') {
      query.approvalStatus = status;
    }

    if (search) {
      query.$or = [
        { organizationName: new RegExp(search, 'i') },
        { contactEmail: new RegExp(search, 'i') },
        { category: new RegExp(search, 'i') },
      ];
    }

    const total = await ServiceProvider.countDocuments(query);
    const providers = await ServiceProvider.find(query)
      .populate('user', 'name email phoneNumber status createdAt')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / limit),
      data: providers,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve or Reject a service provider
// @route   PUT /api/admin/providers/:id/status
// @access  Private (Admin)
exports.updateProviderApprovalStatus = async (req, res, next) => {
  try {
    const { status, rejectionReason } = req.body;

    if (!['approved', 'rejected', 'suspended', 'pending'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be approved, rejected, suspended, or pending.',
      });
    }

    const provider = await ServiceProvider.findById(req.params.id).populate('user');
    if (!provider) {
      return res.status(404).json({ success: false, message: 'Provider not found.' });
    }

    provider.approvalStatus = status;
    if (status === 'approved') {
      provider.approvedAt = new Date();
      provider.approvedBy = req.user._id;
      provider.rejectionReason = '';

      // Also ensure user status is active
      if (provider.user) {
        await User.findByIdAndUpdate(provider.user._id, { status: 'active' });
      }

      // Check if provider already has at least one default branch, otherwise create one
      const centreExists = await ServiceCentre.findOne({ serviceProvider: provider._id });
      if (!centreExists) {
        await ServiceCentre.create({
          serviceProvider: provider._id,
          name: `${provider.organizationName} - Main Branch`,
          branchCode: 'MAIN',
          category: provider.category,
          address: {
            street: 'Main Street',
            city: 'Bengaluru',
            state: 'Karnataka',
            postalCode: '560001',
            country: 'India',
          },
          location: {
            type: 'Point',
            coordinates: [77.5946, 12.9716],
          },
          contactPhone: provider.contactPhone || '',
          contactEmail: provider.contactEmail || '',
        });
      }
    } else if (status === 'rejected') {
      provider.rejectionReason = rejectionReason || 'Documentation did not meet criteria.';
    }

    await provider.save();

    // Push notification to provider's user
    if (provider.user) {
      const notification = await Notification.create({
        user: provider.user._id,
        title: `Account Status Update: ${status.toUpperCase()}`,
        message:
          status === 'approved'
            ? 'Congratulations! Your organization account has been approved by the administrator. You now have full access to operational counters and queues.'
            : `Your organization registration status was updated to ${status}. ${provider.rejectionReason || ''}`,
        type: 'admin',
      });
      emitUserNotification(provider.user._id, notification);
    }

    res.status(200).json({
      success: true,
      message: `Provider status successfully updated to ${status}.`,
      data: provider,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all registered customers
// @route   GET /api/admin/customers
// @access  Private (Admin)
exports.getAllCustomers = async (req, res, next) => {
  try {
    const { search, status, page = 1, limit = 20 } = req.query;

    const query = { role: 'customer' };
    if (status && status !== 'all') {
      query.status = status;
    }
    if (search) {
      query.$or = [
        { name: new RegExp(search, 'i') },
        { email: new RegExp(search, 'i') },
        { phoneNumber: new RegExp(search, 'i') },
      ];
    }

    const total = await User.countDocuments(query);
    const customers = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / limit),
      data: customers,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Suspend or Reactivate a user account (Customer or Provider)
// @route   PUT /api/admin/users/:id/status
// @access  Private (Admin)
exports.updateUserStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be active or suspended.',
      });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Cannot suspend administrator accounts.',
      });
    }

    user.status = status;
    await user.save();

    res.status(200).json({
      success: true,
      message: `User account has been ${status}.`,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        status: user.status,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    View all system feedback and complaints
// @route   GET /api/admin/feedback
// @access  Private (Admin)
exports.getAllFeedback = async (req, res, next) => {
  try {
    const { rating, page = 1, limit = 20 } = req.query;

    const query = {};
    if (rating && rating !== 'all') {
      query.rating = Number(rating);
    }

    const total = await Feedback.countDocuments(query);
    const feedbacks = await Feedback.find(query)
      .populate('user', 'name email phoneNumber')
      .populate('serviceCentre', 'name category')
      .populate('service', 'name code')
      .populate('token', 'tokenNumber bookingTime completedTime')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.status(200).json({
      success: true,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / limit),
      data: feedbacks,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    System reports & token statistics (daily / monthly breakdown)
// @route   GET /api/admin/reports
// @access  Private (Admin)
exports.getSystemReports = async (req, res, next) => {
  try {
    // 7-day token volume trend
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const tokenTrend = await Token.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: '$dateString',
          total: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
          },
          cancelled: {
            $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // Breakdown by category
    const categoryBreakdown = await ServiceCentre.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
        },
      },
    ]);

    // Top busiest service centres
    const busiestCentres = await Token.aggregate([
      {
        $group: {
          _id: '$serviceCentre',
          tokenCount: { $sum: 1 },
        },
      },
      { $sort: { tokenCount: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'servicecentres',
          localField: '_id',
          foreignField: '_id',
          as: 'centreInfo',
        },
      },
      { $unwind: '$centreInfo' },
      {
        $project: {
          tokenCount: 1,
          centreName: '$centreInfo.name',
          category: '$centreInfo.category',
          city: '$centreInfo.address.city',
        },
      },
    ]);

    res.status(200).json({
      success: true,
      data: {
        tokenTrend,
        categoryBreakdown,
        busiestCentres,
      },
    });
  } catch (error) {
    next(error);
  }
};
