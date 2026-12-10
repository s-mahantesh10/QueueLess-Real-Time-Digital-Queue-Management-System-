const jwt = require('jsonwebtoken');
const { User, ServiceProvider } = require('../models');

// Protect routes - JWT verification
const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route. No token provided.',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'The user belonging to this token no longer exists.',
      });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended by an administrator.',
      });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized. Token verification failed or expired.',
    });
  }
};

// Authorize roles middleware
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `User role '${req.user ? req.user.role : 'guest'}' is not authorized to access this route.`,
      });
    }
    next();
  };
};

// Require approved service provider status for operational routes
const requireApprovedProvider = async (req, res, next) => {
  try {
    if (req.user.role === 'admin') {
      // Admins bypass provider checks
      return next();
    }

    if (req.user.role !== 'service_provider') {
      return res.status(403).json({
        success: false,
        message: 'Only registered service providers can access this feature.',
      });
    }

    const provider = await ServiceProvider.findOne({ user: req.user._id });

    if (!provider) {
      return res.status(404).json({
        success: false,
        message: 'Service provider profile not found. Please complete organization registration.',
      });
    }

    if (provider.approvalStatus === 'pending') {
      return res.status(403).json({
        success: false,
        isPendingApproval: true,
        message: 'Your service provider registration is currently PENDING administrator review and approval.',
      });
    }

    if (provider.approvalStatus === 'rejected') {
      return res.status(403).json({
        success: false,
        message: `Your service provider registration was rejected. Reason: ${provider.rejectionReason || 'Contact support'}`,
      });
    }

    if (provider.approvalStatus === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your service provider account has been temporarily suspended by an administrator.',
      });
    }

    req.serviceProvider = provider;
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = {
  protect,
  authorize,
  requireApprovedProvider,
};
