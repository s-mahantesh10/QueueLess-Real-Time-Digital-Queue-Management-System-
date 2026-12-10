const {
  Token,
  Counter,
  Service,
  ServiceCentre,
  Notification,
} = require('../models');
const {
  getTodayDateString,
  refreshQueue,
  validateTokenTransition,
} = require('../services/queueService');
const {
  sendServiceCompletedEmail,
  sendTokenCancellationEmail,
} = require('../services/emailService');
const {
  emitTokenStatusChange,
  emitCounterUpdate,
  emitUserNotification,
} = require('../sockets/queueSocket');

// @desc    Get live queue status for a specific service centre (Provider & Staff view)
// @route   GET /api/queue/centre/:centreId
// @access  Private (Provider / Admin)
exports.getLiveQueueForCentre = async (req, res, next) => {
  try {
    const { centreId } = req.params;
    const { serviceId } = req.query;
    const today = getTodayDateString();

    const waitingQuery = {
      serviceCentre: centreId,
      dateString: today,
      status: 'waiting',
    };
    if (serviceId) waitingQuery.service = serviceId;

    const [waitingTokens, activeTokens, counters, centre] = await Promise.all([
      Token.find(waitingQuery)
        .populate('user', 'name phoneNumber email')
        .populate('service', 'name code estimatedDurationMinutes')
        .sort({ tokenSequence: 1 }),
      Token.find({
        serviceCentre: centreId,
        dateString: today,
        status: { $in: ['calling', 'called', 'serving'] },
      })
        .populate('user', 'name phoneNumber email')
        .populate('service', 'name code')
        .populate('counter', 'counterNumber counterName staffName'),
      Counter.find({ serviceCentre: centreId })
        .populate('assignedServices', 'name code')
        .populate({
          path: 'currentServingToken',
          populate: [
            { path: 'user', select: 'name phoneNumber' },
            { path: 'service', select: 'name code' },
          ],
        }),
      ServiceCentre.findById(centreId).select('name branchCode category address'),
    ]);

    res.status(200).json({
      success: true,
      data: {
        centre,
        counters,
        activeTokens,
        waitingTokens,
        summary: {
          waitingCount: waitingTokens.length,
          servingCount: activeTokens.length,
          activeCountersCount: counters.filter((c) => c.status === 'active').length,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Call next customer in queue for a counter (Concurrency-Safe)
// @route   POST /api/queue/call-next
// @access  Private (Provider)
exports.callNextCustomer = async (req, res, next) => {
  try {
    const { counterId } = req.body;

    const counter = await Counter.findById(counterId);
    if (!counter) {
      return res.status(404).json({ success: false, message: 'Counter not found.' });
    }

    if (counter.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Cannot call next customer on a closed or paused counter. Please activate counter first.',
      });
    }

    const today = getTodayDateString();

    // Query next waiting customer matching counter's assigned services
    const query = {
      serviceCentre: counter.serviceCentre,
      dateString: today,
      status: 'waiting',
    };

    if (counter.assignedServices && counter.assignedServices.length > 0) {
      query.service = { $in: counter.assignedServices };
    }

    // Concurrency-safe atomic token claiming loop:
    // Fetches candidate and atomically transitions from 'waiting' -> 'calling'
    let claimedToken = null;
    const candidateTokens = await Token.find(query)
      .sort({ tokenSequence: 1 })
      .limit(5);

    for (const candidate of candidateTokens) {
      const updated = await Token.findOneAndUpdate(
        {
          _id: candidate._id,
          status: 'waiting', // Guard: only update if STILL waiting
        },
        {
          status: 'calling',
          calledTime: new Date(),
          counter: counter._id,
        },
        {
          new: true,
        }
      )
        .populate('user', 'name email phoneNumber')
        .populate('service', 'name code estimatedDurationMinutes');

      if (updated) {
        claimedToken = updated;
        break; // Successfully claimed without conflict
      }
    }

    if (!claimedToken) {
      return res.status(200).json({
        success: false,
        message: 'No waiting customers in queue for this counter at this moment.',
      });
    }

    // Update counter's currently serving token
    counter.currentServingToken = claimedToken._id;
    await counter.save();

    // Notify customer
    const notification = await Notification.create({
      user: claimedToken.user._id,
      title: 'Now Calling Your Token!',
      message: `Token ${claimedToken.tokenNumber} is now being called to ${counter.counterName}! Please proceed to the counter.`,
      type: 'turn_approaching',
      relatedToken: claimedToken._id,
    });
    emitUserNotification(claimedToken.user._id, notification);

    // Socket.IO event emissions
    emitTokenStatusChange(claimedToken.user._id, counter.serviceCentre, {
      tokenId: claimedToken._id,
      tokenNumber: claimedToken.tokenNumber,
      status: 'calling',
      counterNumber: counter.counterNumber,
      counterName: counter.counterName,
    });

    emitCounterUpdate(counter.serviceCentre, {
      counterId: counter._id,
      counterNumber: counter.counterNumber,
      status: counter.status,
      currentServingToken: claimedToken,
    });

    // Recalculate queue for rest of waiting customers
    await refreshQueue(counter.serviceCentre, claimedToken.service._id);

    res.status(200).json({
      success: true,
      message: `Now calling token ${claimedToken.tokenNumber} to ${counter.counterName}.`,
      data: {
        token: claimedToken,
        counter,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark customer token as currently being served
// @route   POST /api/queue/start-serving/:tokenId
// @access  Private (Provider)
exports.startServing = async (req, res, next) => {
  try {
    const { tokenId } = req.params;
    const token = await Token.findById(tokenId).populate('service');

    if (!token) {
      return res.status(404).json({ success: false, message: 'Token not found.' });
    }

    // State transition guard
    const transitionCheck = validateTokenTransition(token.status, 'serving');
    if (!transitionCheck.valid) {
      return res.status(400).json({
        success: false,
        message: transitionCheck.message,
      });
    }

    token.status = 'serving';
    token.serviceStartTime = new Date();
    await token.save();

    emitTokenStatusChange(token.user, token.serviceCentre, {
      tokenId: token._id,
      tokenNumber: token.tokenNumber,
      status: 'serving',
    });

    res.status(200).json({
      success: true,
      message: `Token ${token.tokenNumber} is now in service.`,
      data: token,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark customer token as completed
// @route   POST /api/queue/complete/:tokenId
// @access  Private (Provider)
exports.markServed = async (req, res, next) => {
  try {
    const { tokenId } = req.params;
    const token = await Token.findById(tokenId)
      .populate('user', 'name email')
      .populate('serviceCentre', 'name')
      .populate('service');

    if (!token) {
      return res.status(404).json({ success: false, message: 'Token not found.' });
    }

    // State transition guard
    const transitionCheck = validateTokenTransition(token.status, 'completed');
    if (!transitionCheck.valid) {
      return res.status(400).json({
        success: false,
        message: transitionCheck.message,
      });
    }

    token.status = 'completed';
    token.completedTime = new Date();
    await token.save();

    // Clear counter's current token
    if (token.counter) {
      await Counter.findByIdAndUpdate(token.counter, {
        currentServingToken: null,
      });

      emitCounterUpdate(token.serviceCentre._id, {
        counterId: token.counter,
        currentServingToken: null,
      });
    }

    // Refresh remaining queue
    await refreshQueue(token.serviceCentre._id, token.service._id);

    // Send service completed email with rating link
    if (token.user && token.user.email) {
      sendServiceCompletedEmail(
        token.user.email,
        token.user.name,
        token.tokenNumber,
        token.serviceCentre ? token.serviceCentre.name : 'Service Centre'
      );
    }

    // Create In-App Notification
    const notification = await Notification.create({
      user: token.user._id,
      title: 'Service Completed',
      message: `Your visit for token ${token.tokenNumber} is marked completed. Thank you!`,
      type: 'service_completed',
      relatedToken: token._id,
    });
    emitUserNotification(token.user._id, notification);

    emitTokenStatusChange(token.user._id, token.serviceCentre._id, {
      tokenId: token._id,
      tokenNumber: token.tokenNumber,
      status: 'completed',
    });

    res.status(200).json({
      success: true,
      message: `Token ${token.tokenNumber} marked as completed successfully.`,
      data: token,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Skip absent customer who did not show up
// @route   POST /api/queue/skip/:tokenId
// @access  Private (Provider)
exports.skipCustomer = async (req, res, next) => {
  try {
    const { tokenId } = req.params;
    const { reason } = req.body;

    const token = await Token.findById(tokenId);
    if (!token) {
      return res.status(404).json({ success: false, message: 'Token not found.' });
    }

    // State transition guard
    const transitionCheck = validateTokenTransition(token.status, 'skipped');
    if (!transitionCheck.valid) {
      return res.status(400).json({
        success: false,
        message: transitionCheck.message,
      });
    }

    token.status = 'skipped';
    token.notes = reason || 'Customer absent when called';
    await token.save();

    // Clear counter's current token if this was assigned
    if (token.counter) {
      await Counter.findByIdAndUpdate(token.counter, {
        currentServingToken: null,
      });

      emitCounterUpdate(token.serviceCentre, {
        counterId: token.counter,
        currentServingToken: null,
      });
    }

    // Refresh queue
    await refreshQueue(token.serviceCentre, token.service);

    emitTokenStatusChange(token.user, token.serviceCentre, {
      tokenId: token._id,
      tokenNumber: token.tokenNumber,
      status: 'skipped',
    });

    res.status(200).json({
      success: true,
      message: `Token ${token.tokenNumber} marked as skipped.`,
      data: token,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel token by service provider
// @route   POST /api/queue/cancel/:tokenId
// @access  Private (Provider)
exports.cancelTokenByProvider = async (req, res, next) => {
  try {
    const { tokenId } = req.params;
    const { reason } = req.body;

    const token = await Token.findById(tokenId).populate('user', 'name email');
    if (!token) {
      return res.status(404).json({ success: false, message: 'Token not found.' });
    }

    // State transition guard
    const transitionCheck = validateTokenTransition(token.status, 'cancelled');
    if (!transitionCheck.valid) {
      return res.status(400).json({
        success: false,
        message: transitionCheck.message,
      });
    }

    token.status = 'cancelled';
    token.cancelledTime = new Date();
    token.cancellationReason = reason || 'Cancelled by service provider';
    await token.save();

    if (token.counter) {
      await Counter.findByIdAndUpdate(token.counter, {
        currentServingToken: null,
      });
    }

    await refreshQueue(token.serviceCentre, token.service);

    if (token.user && token.user.email) {
      sendTokenCancellationEmail(
        token.user.email,
        token.user.name,
        token.tokenNumber,
        token.cancellationReason
      );
    }

    emitTokenStatusChange(token.user._id, token.serviceCentre, {
      tokenId: token._id,
      tokenNumber: token.tokenNumber,
      status: 'cancelled',
    });

    res.status(200).json({
      success: true,
      message: `Token ${token.tokenNumber} cancelled.`,
      data: token,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify Scanned Token QR Code or Token Number (Staff & Provider)
// @route   POST /api/queue/verify-qr
// @access  Private (Provider)
exports.verifyQRCode = async (req, res, next) => {
  try {
    const { qrData, tokenNumber, centreId } = req.body;

    let targetTokenNumber = tokenNumber;

    // If QR code JSON string provided, parse it
    if (qrData) {
      try {
        const parsed = typeof qrData === 'string' ? JSON.parse(qrData) : qrData;
        if (parsed.tokenNumber) {
          targetTokenNumber = parsed.tokenNumber;
        }
      } catch {
        targetTokenNumber = qrData.trim();
      }
    }

    if (!targetTokenNumber) {
      return res.status(400).json({
        success: false,
        message: 'Please provide either the scanned QR data or token number.',
      });
    }

    const query = { tokenNumber: targetTokenNumber.trim() };
    if (centreId) query.serviceCentre = centreId;

    const token = await Token.findOne(query)
      .populate('user', 'name email phoneNumber avatarUrl')
      .populate('service', 'name code estimatedDurationMinutes')
      .populate('serviceCentre', 'name category branchCode address')
      .populate('counter', 'counterNumber counterName');

    if (!token) {
      return res.status(404).json({
        success: false,
        message: `No active or recorded token found for '${targetTokenNumber}'.`,
      });
    }

    res.status(200).json({
      success: true,
      message: `Verified Token ${token.tokenNumber}!`,
      data: token,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle or update counter status (active, paused, closed)
// @route   PUT /api/queue/counter/:counterId/status
// @access  Private (Provider)
exports.toggleCounterStatus = async (req, res, next) => {
  try {
    const { counterId } = req.params;
    const { status } = req.body;

    if (!['active', 'paused', 'closed'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be active, paused, or closed.',
      });
    }

    const counter = await Counter.findById(counterId);
    if (!counter) {
      return res.status(404).json({ success: false, message: 'Counter not found.' });
    }

    counter.status = status;
    if (status === 'closed' && counter.currentServingToken) {
      // Clear current token assignment if counter is closing
      counter.currentServingToken = null;
    }
    await counter.save();

    emitCounterUpdate(counter.serviceCentre, {
      counterId: counter._id,
      counterNumber: counter.counterNumber,
      status: counter.status,
      currentServingToken: counter.currentServingToken,
    });

    res.status(200).json({
      success: true,
      message: `Counter #${counter.counterNumber} status set to ${status}.`,
      data: counter,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Public Live Display screen for waiting rooms / TVs
// @route   GET /api/queue/display/:centreId
// @access  Public
exports.getPublicDisplayData = async (req, res, next) => {
  try {
    const { centreId } = req.params;
    const today = getTodayDateString();

    const [centre, counters, servingTokens, nextWaitingTokens] = await Promise.all([
      ServiceCentre.findById(centreId).select('name branchCode category address'),
      Counter.find({ serviceCentre: centreId, status: 'active' }).select(
        'counterNumber counterName staffName currentServingToken'
      ),
      Token.find({
        serviceCentre: centreId,
        dateString: today,
        status: { $in: ['calling', 'called', 'serving'] },
      })
        .populate('service', 'name code')
        .populate('counter', 'counterNumber counterName')
        .sort({ updatedAt: -1 }),
      Token.find({
        serviceCentre: centreId,
        dateString: today,
        status: 'waiting',
      })
        .select('tokenNumber queuePosition estimatedWaitMinutes service')
        .populate('service', 'name code')
        .sort({ tokenSequence: 1 })
        .limit(10),
    ]);

    if (!centre) {
      return res.status(404).json({ success: false, message: 'Service centre not found.' });
    }

    res.status(200).json({
      success: true,
      data: {
        centre,
        counters,
        servingTokens,
        nextWaitingTokens,
        lastUpdated: new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
};
