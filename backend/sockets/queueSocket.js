const jwt = require('jsonwebtoken');

let ioInstance = null;

const initializeSocket = (io) => {
  ioInstance = io;

  // JWT Authentication middleware for Socket.IO connections
  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      (socket.handshake.headers?.authorization &&
        socket.handshake.headers.authorization.replace('Bearer ', ''));

    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.user = decoded; // { id, role, name, email }
      } catch (err) {
        socket.user = null;
      }
    } else {
      socket.user = null; // Guest or public waiting room TV
    }
    next();
  });

  io.on('connection', (socket) => {
    console.log(
      `🔌 Socket connected: ${socket.id} (User: ${socket.user ? socket.user.name + ' [' + socket.user.role + ']' : 'Public Screen'})`
    );

    // Join specific service centre room (public display or facility room)
    socket.on('join_service_centre', (centreId) => {
      if (centreId) {
        socket.join(`centre_${centreId}`);
        console.log(`Socket ${socket.id} subscribed to centre_${centreId}`);
      }
    });

    socket.on('leave_service_centre', (centreId) => {
      if (centreId) {
        socket.leave(`centre_${centreId}`);
        console.log(`Socket ${socket.id} unsubscribed from centre_${centreId}`);
      }
    });

    // Join queue room
    socket.on('join_queue', ({ centreId, serviceId }) => {
      if (centreId && serviceId) {
        const room = `queue_${centreId}_${serviceId}`;
        socket.join(room);
        console.log(`Socket ${socket.id} subscribed to ${room}`);
      }
    });

    // Join private personal user room - PROTECTED via JWT
    socket.on('join_user', (userId) => {
      if (!socket.user || socket.user.id !== userId) {
        console.warn(
          `⚠️ Denied unauthorized attempt by socket ${socket.id} to join user_${userId}`
        );
        return socket.emit('auth_error', {
          message: 'Unauthorized: Cannot join private user channel without matching authentication token.',
        });
      }

      socket.join(`user_${userId}`);
      console.log(`🔒 Authenticated socket ${socket.id} joined personal room user_${userId}`);
    });

    socket.on('disconnect', () => {
      console.log(`🔌 Socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

const getIO = () => {
  if (!ioInstance) {
    throw new Error('Socket.IO has not been initialized yet!');
  }
  return ioInstance;
};

// Emit live queue updates (Sanitized: NO customer emails or phone numbers broadcast publicly)
const emitQueueUpdate = (centreId, serviceId, queueData) => {
  if (!ioInstance) return;

  const sanitizedData = {
    serviceId: queueData.serviceId,
    serviceCentreId: queueData.serviceCentreId,
    waitingCount: queueData.waitingCount,
    // Sanitize waiting tokens for public/centre room
    waitingTokens: (queueData.waitingTokens || []).map((t) => ({
      id: t._id || t.id,
      tokenNumber: t.tokenNumber,
      queuePosition: t.queuePosition,
      estimatedWaitMinutes: t.estimatedWaitMinutes,
      bookingTime: t.bookingTime,
    })),
    currentlyServing: (queueData.currentlyServing || []).map((c) => ({
      tokenNumber: c.tokenNumber,
      counterName: c.counterName || (c.counter ? c.counter.counterName : 'General'),
      counterNumber: c.counterNumber || (c.counter ? c.counter.counterNumber : 1),
      status: c.status,
    })),
    lastUpdated: new Date().toISOString(),
  };

  ioInstance.to(`centre_${centreId}`).emit('queue_updated', sanitizedData);
  if (serviceId) {
    ioInstance.to(`queue_${centreId}_${serviceId}`).emit('queue_updated', sanitizedData);
  }
};

// Emit token status change (Sent privately to user, and sanitized tokenNumber to centre)
const emitTokenStatusChange = (userId, centreId, tokenData) => {
  if (!ioInstance) return;

  if (userId) {
    ioInstance.to(`user_${userId}`).emit('token_status_changed', tokenData);
  }

  if (centreId) {
    ioInstance.to(`centre_${centreId}`).emit('token_status_changed', {
      tokenId: tokenData.tokenId,
      tokenNumber: tokenData.tokenNumber,
      status: tokenData.status,
      counterNumber: tokenData.counterNumber,
      counterName: tokenData.counterName,
    });
  }
};

// Emit turn approaching alert to the specific customer
const emitTurnApproachingAlert = (userId, alertData) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user_${userId}`).emit('turn_approaching', alertData);
};

// Emit counter update (e.g. counter closed, serving token, paused)
const emitCounterUpdate = (centreId, counterData) => {
  if (!ioInstance || !centreId) return;
  ioInstance.to(`centre_${centreId}`).emit('counter_updated', counterData);
};

// Emit general user notification
const emitUserNotification = (userId, notification) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user_${userId}`).emit('new_notification', notification);
};

module.exports = {
  initializeSocket,
  getIO,
  emitQueueUpdate,
  emitTokenStatusChange,
  emitTurnApproachingAlert,
  emitCounterUpdate,
  emitUserNotification,
};
