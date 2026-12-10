const crypto = require('crypto');
const { User, ServiceProvider } = require('../models');
const { sendPasswordResetEmail } = require('../services/emailService');

// @desc    Register a new customer or service provider
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      role = 'customer',
      phoneNumber,
      organizationName,
      category,
      registrationNumber,
      taxOrLicenseNumber,
      description,
      contactPhone,
      website,
    } = req.body;

    // Validation
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide full name, email address, and password.',
      });
    }

    const cleanEmail = email.toLowerCase().trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    // Prevent direct admin registration via public endpoint
    if (role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Administrator accounts cannot be registered via public endpoint.',
      });
    }

    if (role === 'service_provider' && (!organizationName || !category)) {
      return res.status(400).json({
        success: false,
        message: 'Organization name and category are required for Service Provider registration.',
      });
    }

    // Check if user already exists
    const userExists = await User.findOne({ email: cleanEmail });
    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email address already exists. Please log in or use another email.',
      });
    }

    // Create user immediately (no OTP step)
    const user = new User({
      name: name.trim(),
      email: cleanEmail,
      password,
      role: role === 'service_provider' ? 'service_provider' : 'customer',
      phoneNumber: phoneNumber ? phoneNumber.trim() : '',
      status: 'active',
      isEmailVerified: true,
    });
    await user.save();

    // If registering as a Service Provider, create associated ServiceProvider record
    let providerDoc = null;
    if (user.role === 'service_provider') {
      providerDoc = await ServiceProvider.create({
        user: user._id,
        organizationName: organizationName.trim(),
        category,
        registrationNumber: registrationNumber ? registrationNumber.trim() : '',
        taxOrLicenseNumber: taxOrLicenseNumber ? taxOrLicenseNumber.trim() : '',
        description: description ? description.trim() : '',
        contactEmail: cleanEmail,
        contactPhone: contactPhone ? contactPhone.trim() : phoneNumber || '',
        website: website ? website.trim() : '',
        approvalStatus: 'pending', // Strictly PENDING until admin approves
      });
    }

    // Generate JWT token
    const token = user.getSignedJwtToken();

    res.status(201).json({
      success: true,
      message:
        user.role === 'service_provider'
          ? 'Registration submitted! Your provider account is in PENDING status awaiting admin approval.'
          : 'Registration successful! Welcome to QueueLess.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        phoneNumber: user.phoneNumber,
        status: user.status,
      },
      provider: providerDoc
        ? {
            id: providerDoc._id,
            organizationName: providerDoc.organizationName,
            category: providerDoc.category,
            approvalStatus: providerDoc.approvalStatus,
          }
        : null,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify email address using token (URL link fallback)
// @route   GET /api/auth/verify-email/:token or POST /api/auth/verify-email
// @access  Public
exports.verifyEmail = async (req, res, next) => {
  try {
    const token = req.params.token || req.body.token || req.query.token;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'Verification token is required.',
      });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      verificationToken: hashedToken,
      verificationTokenExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired email verification link.',
      });
    }

    user.isEmailVerified = true;
    user.verificationToken = undefined;
    user.verificationTokenExpires = undefined;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Email verified successfully! You can now log in or continue.',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login user (Customer, Service Provider, or Admin)
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email address and password.',
      });
    }

    // Find user and include password for comparison
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // Check account status
    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended by an administrator. Please contact support.',
      });
    }

    let provider = null;
    if (user.role === 'service_provider') {
      provider = await ServiceProvider.findOne({ user: user._id });
    }

    // Generate JWT token
    const token = user.getSignedJwtToken();

    res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        phoneNumber: user.phoneNumber,
        status: user.status,
      },
      provider: provider
        ? {
            id: provider._id,
            organizationName: provider.organizationName,
            category: provider.category,
            approvalStatus: provider.approvalStatus,
            rejectionReason: provider.rejectionReason,
            logoUrl: provider.logoUrl,
          }
        : null,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Forgot password - generate reset token link and send email
// @route   POST /api/auth/forgot-password
// @access  Public
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your registered email address.',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      // Do not disclose whether email exists for security
      return res.status(200).json({
        success: true,
        message: 'If an account exists with this email, a password reset link has been sent.',
      });
    }

    const resetToken = user.generateResetPasswordToken();
    await user.save();

    await sendPasswordResetEmail(user.email, user.name, resetToken);

    res.status(200).json({
      success: true,
      message: 'If an account exists with this email, a password reset link has been sent.',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset password using secure reset token
// @route   POST /api/auth/reset-password
// @access  Public
exports.resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = req.body;

    if (!newPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password is required.',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'A valid password reset token is required.',
      });
    }

    const hashedToken = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired password reset token link.',
      });
    }

    // Set new password (will be hashed automatically by UserSchema pre-save)
    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password reset successful! You can now log in with your new password.',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get currently logged in user profile
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    let provider = null;

    if (user.role === 'service_provider') {
      provider = await ServiceProvider.findOne({ user: user._id });
    }

    res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        phoneNumber: user.phoneNumber,
        status: user.status,
        createdAt: user.createdAt,
      },
      provider: provider
        ? {
            id: provider._id,
            organizationName: provider.organizationName,
            category: provider.category,
            approvalStatus: provider.approvalStatus,
            rejectionReason: provider.rejectionReason,
            logoUrl: provider.logoUrl,
          }
        : null,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/update-profile
// @access  Private
exports.updateProfile = async (req, res, next) => {
  try {
    const { name, phoneNumber } = req.body;
    const user = await User.findById(req.user._id);

    if (name) user.name = name.trim();
    if (phoneNumber !== undefined) user.phoneNumber = phoneNumber.trim();

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        phoneNumber: user.phoneNumber,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Logout user / invalidate session
// @route   POST /api/auth/logout
// @access  Private
exports.logout = async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
};
