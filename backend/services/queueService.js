const QRCode = require('qrcode');
const {
  Token,
  TokenSequence,
  Service,
  ServiceCentre,
  Counter,
  Notification,
} = require('../models');
const {
  emitQueueUpdate,
  emitTokenStatusChange,
  emitTurnApproachingAlert,
  emitUserNotification,
} = require('../sockets/queueSocket');
const {
  sendTurnApproachingEmail,
  sendQueueUpdateEmail,
} = require('./emailService');

// Get current date string formatted as YYYY-MM-DD
const getTodayDateString = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Valid token state transitions check
 * Allowed flow:
 * waiting -> calling, called, cancelled, skipped
 * calling / called -> serving, skipped, cancelled
 * serving -> completed
 * completed, cancelled, skipped -> terminal (no further changes)
 */
const validateTokenTransition = (currentStatus, newStatus) => {
  const allowedTransitions = {
    waiting: ['calling', 'called', 'cancelled', 'skipped'],
    calling: ['serving', 'skipped', 'cancelled'],
    called: ['serving', 'skipped', 'cancelled'],
    serving: ['completed'],
    completed: [], // Terminal
    cancelled: [], // Terminal
    skipped: [],   // Terminal
  };

  const allowed = allowedTransitions[currentStatus] || [];
  if (!allowed.includes(newStatus)) {
    return {
      valid: false,
      message: `Invalid state transition from '${currentStatus}' to '${newStatus}'. Terminal or invalid status flow.`,
    };
  }

  return { valid: true };
};

/**
 * Concurrency-safe atomic token sequence generator
 */
const getNextSequence = async (serviceCentreId, serviceId, dateString) => {
  const result = await TokenSequence.findOneAndUpdate(
    {
      serviceCentre: serviceCentreId,
      service: serviceId,
      dateString,
    },
    {
      $inc: { lastSequence: 1 },
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    }
  );
  return result.lastSequence;
};

/**
 * Generate QR code data URL for a digital token
 */
const generateTokenQRCode = async (tokenPayload) => {
  try {
    const payloadString =
      typeof tokenPayload === 'string' ? tokenPayload : JSON.stringify(tokenPayload);
    const qrDataUrl = await QRCode.toDataURL(payloadString, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 256,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    });
    return qrDataUrl;
  } catch (error) {
    console.error('Error generating token QR code:', error);
    return '';
  }
};

/**
 * Calculate estimated wait time using:
 * - Number of customers ahead
 * - Average service duration
 * - Active counters
 * - Current counter workload
 */
const calculateQueueMetrics = async (serviceCentreId, serviceId, dateString) => {
  const waitingTokensCount = await Token.countDocuments({
    serviceCentre: serviceCentreId,
    service: serviceId,
    dateString,
    status: 'waiting',
  });

  const service = await Service.findById(serviceId);
  const durationPerCustomer = service ? service.estimatedDurationMinutes : 15;

  // Active counters assigned to this service
  const activeCounters = await Counter.find({
    serviceCentre: serviceCentreId,
    assignedServices: serviceId,
    status: 'active',
  });

  const activeCount = Math.max(activeCounters.length, 1);

  // Active counters currently busy serving
  const busyCountersCount = activeCounters.filter((c) => !!c.currentServingToken).length;
  // Ongoing workload factor
  const ongoingWorkloadMinutes = Math.round(
    (busyCountersCount * durationPerCustomer) / (activeCount * 2)
  );

  const estimatedWaitMinutes = Math.max(
    Math.ceil((waitingTokensCount * durationPerCustomer) / activeCount) + ongoingWorkloadMinutes,
    0
  );

  return {
    queuePosition: waitingTokensCount + 1,
    estimatedWaitMinutes,
  };
};

/**
 * Recalculate queue positions and estimated wait times for all waiting tokens in a queue
 * Triggered after any token is called, completed, cancelled, or skipped
 */
const refreshQueue = async (serviceCentreId, serviceId) => {
  try {
    const dateString = getTodayDateString();

    const service = await Service.findById(serviceId);
    if (!service) return;

    const durationPerCustomer = service.estimatedDurationMinutes || 15;
    const activeCounters = await Counter.find({
      serviceCentre: serviceCentreId,
      assignedServices: serviceId,
      status: 'active',
    });
    const countersFactor = Math.max(activeCounters.length, 1);

    // Fetch all waiting tokens in sequence
    const waitingTokens = await Token.find({
      serviceCentre: serviceCentreId,
      service: serviceId,
      dateString,
      status: 'waiting',
    })
      .sort({ tokenSequence: 1 })
      .populate('user', 'name email');

    // Update each waiting token's queuePosition and wait time
    for (let i = 0; i < waitingTokens.length; i++) {
      const token = waitingTokens[i];
      const newPosition = i + 1;
      const newWait = Math.ceil((i * durationPerCustomer) / countersFactor);

      token.queuePosition = newPosition;
      token.estimatedWaitMinutes = newWait;

      // Turn approaching alert when 1 or 2 customers are ahead
      if (newPosition <= 2 && !token.isNotifiedApproaching) {
        token.isNotifiedApproaching = true;

        // Push real-time alert via Socket.IO
        emitTurnApproachingAlert(token.user._id, {
          tokenNumber: token.tokenNumber,
          queuePosition: newPosition,
          estimatedWaitMinutes: newWait,
          message: `⚡ Your turn is approaching! You are now #${newPosition} in line.`,
        });

        // Create persistent notification record
        await Notification.create({
          user: token.user._id,
          title: '⚡ Your Turn is Approaching!',
          message: `Token ${token.tokenNumber} is now #${newPosition} in line. Please proceed near the service counter.`,
          type: 'turn_approaching',
          relatedToken: token._id,
        });

        // Send email notification
        const centre = await ServiceCentre.findById(serviceCentreId);
        if (token.user && token.user.email) {
          sendTurnApproachingEmail(
            token.user.email,
            token.user.name,
            token.tokenNumber,
            centre ? centre.name : 'Service Centre'
          );
        }
      }

      await token.save();

      // Emit individual status update to user
      emitTokenStatusChange(token.user._id, serviceCentreId, {
        tokenId: token._id,
        tokenNumber: token.tokenNumber,
        queuePosition: newPosition,
        estimatedWaitMinutes: newWait,
        status: token.status,
      });
    }

    // Broadcast updated queue state to centre and queue rooms
    const servingTokens = await Token.find({
      serviceCentre: serviceCentreId,
      service: serviceId,
      dateString,
      status: { $in: ['calling', 'called', 'serving'] },
    }).populate('counter', 'counterNumber counterName');

    emitQueueUpdate(serviceCentreId, serviceId, {
      serviceId,
      serviceCentreId,
      waitingCount: waitingTokens.length,
      waitingTokens: waitingTokens.map((t) => ({
        id: t._id,
        tokenNumber: t.tokenNumber,
        queuePosition: t.queuePosition,
        estimatedWaitMinutes: t.estimatedWaitMinutes,
        bookingTime: t.bookingTime,
      })),
      currentlyServing: servingTokens.map((t) => ({
        tokenNumber: t.tokenNumber,
        counterName: t.counter ? t.counter.counterName : 'General Counter',
        counterNumber: t.counter ? t.counter.counterNumber : 1,
        status: t.status,
      })),
    });
  } catch (error) {
    console.error('Error refreshing queue:', error);
  }
};

module.exports = {
  getTodayDateString,
  validateTokenTransition,
  getNextSequence,
  generateTokenQRCode,
  calculateQueueMetrics,
  refreshQueue,
};
