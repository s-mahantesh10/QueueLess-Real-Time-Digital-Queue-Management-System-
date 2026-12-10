const {
  User,
  Token,
  Service,
  ServiceCentre,
  Feedback,
  Notification,
} = require('../models');
const {
  getTodayDateString,
  getNextSequence,
  generateTokenQRCode,
  calculateQueueMetrics,
  refreshQueue,
} = require('../services/queueService');
const {
  sendTokenBookingEmail,
  sendTokenCancellationEmail,
} = require('../services/emailService');
const {
  emitTokenStatusChange,
  emitUserNotification,
} = require('../sockets/queueSocket');

// @desc    Get customer dashboard data (active tokens, stats, recent notifications, recent bookings)
// @route   GET /api/customer/dashboard
// @access  Private (Customer)
exports.getCustomerDashboard = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const dateString = getTodayDateString();

    // Find active token(s) (waiting, calling, serving)
    const activeTokens = await Token.find({
      user: userId,
      status: { $in: ['waiting', 'calling', 'serving'] },
    })
      .populate('serviceCentre', 'name category address contactPhone location')
      .populate('service', 'name code estimatedDurationMinutes')
      .populate('counter', 'counterNumber counterName')
      .sort({ createdAt: -1 });

    // Calculate total completed, cancelled, skipped, and total bookings
    const [totalCompleted, totalCancelled, totalSkipped, totalBookings] = await Promise.all([
      Token.countDocuments({ user: userId, status: 'completed' }),
      Token.countDocuments({ user: userId, status: 'cancelled' }),
      Token.countDocuments({ user: userId, status: 'skipped' }),
      Token.countDocuments({ user: userId }),
    ]);

    // Recent 5 bookings
    const recentBookings = await Token.find({ user: userId })
      .populate('serviceCentre', 'name category address')
      .populate('service', 'name code')
      .populate('counter', 'counterNumber counterName')
      .sort({ createdAt: -1 })
      .limit(5);

    // Recent notifications
    const recentNotifications = await Notification.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(5);

    // Fetch user profile info
    const userDoc = await User.findById(userId).select('name email phoneNumber avatarUrl isEmailVerified createdAt');

    res.status(200).json({
      success: true,
      data: {
        user: userDoc,
        activeTokens,
        recentBookings,
        stats: {
          activeCount: activeTokens.length,
          totalCompleted,
          totalCancelled,
          totalSkipped,
          totalBookings,
        },
        recentNotifications,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Book a new digital token
// @route   POST /api/customer/book-token
// @access  Private (Customer)
exports.bookToken = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { serviceCentreId, serviceId, notes } = req.body;

    if (!serviceCentreId || !serviceId) {
      return res.status(400).json({
        success: false,
        message: 'Service Centre and Service ID are required.',
      });
    }

    const service = await Service.findById(serviceId);
    if (!service || !service.isActive) {
      return res.status(400).json({
        success: false,
        message: 'The selected service is currently unavailable or inactive.',
      });
    }

    const centre = await ServiceCentre.findById(serviceCentreId);
    if (!centre || !centre.isActive) {
      return res.status(400).json({
        success: false,
        message: 'The selected service centre is currently inactive or closed.',
      });
    }

    const dateString = getTodayDateString();

    // Check duplicate booking policy
    if (!service.allowMultipleActiveBookings) {
      const existingActiveToken = await Token.findOne({
        user: userId,
        service: serviceId,
        serviceCentre: serviceCentreId,
        dateString,
        status: { $in: ['waiting', 'calling', 'serving'] },
      });

      if (existingActiveToken) {
        return res.status(400).json({
          success: false,
          message: `You already have an active token (${existingActiveToken.tokenNumber}) for this service today.`,
          existingTokenId: existingActiveToken._id,
        });
      }
    }

    // Check max daily tokens limit for the service
    const totalTodayTokens = await Token.countDocuments({
      service: serviceId,
      dateString,
    });

    if (service.maxDailyTokens && totalTodayTokens >= service.maxDailyTokens) {
      return res.status(400).json({
        success: false,
        message: 'Daily booking limit reached for this service. Please try again tomorrow.',
      });
    }

    // Generate atomic sequence number
    const sequenceNumber = await getNextSequence(serviceCentreId, serviceId, dateString);

    // Format unique token number: e.g. MAIN-CARD-001
    const branchPrefix = centre.branchCode || 'CTR';
    const servicePrefix = service.code || 'SRV';
    const tokenNumber = `${branchPrefix}-${servicePrefix}-${String(sequenceNumber).padStart(3, '0')}`;

    // Calculate queue metrics
    const { queuePosition, estimatedWaitMinutes } = await calculateQueueMetrics(
      serviceCentreId,
      serviceId,
      dateString
    );

    // Generate QR Code data URL
    const qrPayload = {
      tokenNumber,
      serviceCentre: centre.name,
      service: service.name,
      userName: req.user.name,
      date: dateString,
      bookingTime: new Date().toISOString(),
    };
    const qrCodeDataUrl = await generateTokenQRCode(qrPayload);

    // Create Token document
    const newToken = await Token.create({
      tokenNumber,
      tokenSequence: sequenceNumber,
      serviceCentre: serviceCentreId,
      service: serviceId,
      user: userId,
      status: 'waiting',
      dateString,
      queuePosition,
      estimatedWaitMinutes,
      qrCodeDataUrl,
      notes: notes || '',
    });

    // Create In-App Notification
    const notification = await Notification.create({
      user: userId,
      title: 'Token Booked Successfully',
      message: `Your token ${tokenNumber} for ${service.name} at ${centre.name} has been booked. Queue position: #${queuePosition}.`,
      type: 'token_booked',
      relatedToken: newToken._id,
    });
    emitUserNotification(userId, notification);

    // Send confirmation email
    await sendTokenBookingEmail(req.user.email, req.user.name, {
      tokenNumber,
      serviceName: service.name,
      centreName: centre.name,
      estimatedWaitMinutes,
      queuePosition,
    });

    // Refresh queue and broadcast Socket.IO update
    await refreshQueue(serviceCentreId, serviceId);

    // Return populated token response
    const populatedToken = await Token.findById(newToken._id)
      .populate('serviceCentre', 'name category address contactPhone')
      .populate('service', 'name code estimatedDurationMinutes');

    res.status(201).json({
      success: true,
      message: `Token ${tokenNumber} booked successfully!`,
      data: populatedToken,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel an active token
// @route   POST /api/customer/cancel-token/:id
// @access  Private (Customer)
exports.cancelToken = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const userId = req.user._id;

    const token = await Token.findOne({ _id: id, user: userId });

    if (!token) {
      return res.status(404).json({
        success: false,
        message: 'Token not found or does not belong to you.',
      });
    }

    if (['completed', 'cancelled', 'serving'].includes(token.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel a token that is currently '${token.status}'.`,
      });
    }

    token.status = 'cancelled';
    token.cancelledTime = new Date();
    token.cancellationReason = reason || 'Cancelled by customer';
    await token.save();

    // Recalculate queue for waiting customers behind this cancelled token
    await refreshQueue(token.serviceCentre, token.service);

    // Send cancellation email
    await sendTokenCancellationEmail(
      req.user.email,
      req.user.name,
      token.tokenNumber,
      token.cancellationReason
    );

    // Push notification
    const notification = await Notification.create({
      user: userId,
      title: 'Token Cancelled',
      message: `Token ${token.tokenNumber} was cancelled successfully.`,
      type: 'token_cancelled',
      relatedToken: token._id,
    });
    emitUserNotification(userId, notification);

    res.status(200).json({
      success: true,
      message: `Token ${token.tokenNumber} cancelled successfully.`,
      data: token,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get customer booking history (with filtering by status)
// @route   GET /api/customer/history
// @access  Private (Customer)
exports.getBookingHistory = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { status, page = 1, limit = 20 } = req.query;

    const query = { user: userId };
    if (status && status !== 'all') {
      query.status = status;
    }

    const total = await Token.countDocuments(query);
    const tokens = await Token.find(query)
      .populate('serviceCentre', 'name category address contactPhone')
      .populate('service', 'name code estimatedDurationMinutes')
      .populate('counter', 'counterNumber counterName')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    // Also fetch user feedback map for rated tokens
    const tokenIds = tokens.map((t) => t._id);
    const feedbacks = await Feedback.find({ token: { $in: tokenIds } });
    const feedbackMap = {};
    feedbacks.forEach((f) => {
      feedbackMap[f.token.toString()] = f;
    });

    const enrichedTokens = tokens.map((t) => ({
      ...t.toObject(),
      feedback: feedbackMap[t._id.toString()] || null,
    }));

    res.status(200).json({
      success: true,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / limit),
      data: enrichedTokens,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single token details (with real-time queue positioning and serving counter)
// @route   GET /api/customer/token/:id
// @access  Private
exports.getTokenDetails = async (req, res, next) => {
  try {
    const token = await Token.findById(req.params.id)
      .populate('serviceCentre')
      .populate('service')
      .populate('counter')
      .populate('user', 'name email phoneNumber');

    if (!token) {
      return res.status(404).json({
        success: false,
        message: 'Token not found.',
      });
    }

    // Verify token ownership unless admin
    if (
      req.user.role !== 'admin' &&
      token.user._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized access to this token.',
      });
    }

    const tokenObj = token.toObject();

    // Compute live metrics if waiting
    if (token.status === 'waiting') {
      const peopleAhead = await Token.countDocuments({
        serviceCentre: token.serviceCentre._id,
        service: token.service._id,
        dateString: token.dateString,
        status: 'waiting',
        tokenSequence: { $lt: token.tokenSequence },
      });
      tokenObj.peopleAhead = peopleAhead;
      tokenObj.queuePosition = peopleAhead + 1;
    } else {
      tokenObj.peopleAhead = 0;
    }

    // Find currently serving/calling token in this department
    const serving = await Token.findOne({
      serviceCentre: token.serviceCentre._id,
      service: token.service._id,
      dateString: token.dateString,
      status: { $in: ['calling', 'called', 'serving'] },
    }).populate('counter', 'counterNumber counterName');

    if (serving) {
      tokenObj.currentServingToken = {
        tokenNumber: serving.tokenNumber,
        status: serving.status,
        counterNumber: serving.counter?.counterNumber || 1,
        counterName: serving.counter?.counterName || 'Counter 1',
      };
    } else {
      tokenObj.currentServingToken = null;
    }

    res.status(200).json({
      success: true,
      data: tokenObj,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get customer profile
// @route   GET /api/customer/profile
// @access  Private (Customer)
exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update customer profile (name, phone)
// @route   PUT /api/customer/profile
// @access  Private (Customer)
exports.updateProfile = async (req, res, next) => {
  try {
    const { name, phoneNumber } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (name) user.name = name.trim();
    if (phoneNumber !== undefined) user.phoneNumber = phoneNumber.trim();

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        phoneNumber: user.phoneNumber,
        avatarUrl: user.avatarUrl,
        isEmailVerified: user.isEmailVerified,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Change password
// @route   PUT /api/customer/change-password
// @access  Private (Customer)
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both current password and new password.',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password does not match.',
      });
    }

    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password changed successfully.',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Upload profile picture
// @route   POST /api/customer/avatar
// @access  Private (Customer)
exports.uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please upload an image file.',
      });
    }

    const avatarUrl = `/uploads/${req.file.filename}`;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { avatarUrl },
      { new: true }
    ).select('-password');

    res.status(200).json({
      success: true,
      message: 'Profile picture updated successfully.',
      data: {
        avatarUrl,
        user,
      },
    });
  } catch (error) {
    next(error);
  }
};
