const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const nodemailer = require('nodemailer');

let cachedTransporter = null;
let lastConfigHash = '';

/**
 * Clean and parse SMTP configuration from environment variables.
 * Enforces sanitization of App Passwords (strips all whitespace).
 */
const getSmtpConfig = () => {
  const emailUser = (process.env.EMAIL_USER || '').trim().toLowerCase();
  // Strip all whitespace from App Password - Google generates App Passwords as 4-character chunks with spaces
  const emailPass = (process.env.EMAIL_PASS || '').replace(/\s+/g, '');
  const emailHost = (process.env.EMAIL_HOST || 'smtp.gmail.com').trim();
  const emailPort = parseInt(process.env.EMAIL_PORT, 10) || 587;
  const isSecure = process.env.EMAIL_SECURE === 'true' || emailPort === 465;

  const isConfigured = Boolean(emailUser && emailPass);
  const isGmail =
    !emailHost ||
    emailHost.includes('gmail') ||
    emailUser.endsWith('@gmail.com');

  return {
    emailUser,
    emailPass,
    emailHost,
    emailPort,
    isSecure,
    isConfigured,
    isGmail,
  };
};

/**
 * Get or create cached Nodemailer transporter
 */
const getTransporter = () => {
  const config = getSmtpConfig();

  if (!config.isConfigured) {
    return null;
  }

  const currentConfigHash = `${config.emailUser}:${config.emailPass}:${config.emailHost}:${config.emailPort}:${config.isSecure}`;

  if (cachedTransporter && lastConfigHash === currentConfigHash) {
    return cachedTransporter;
  }

  if (config.isGmail) {
    // Gmail SMTP with Google App Password
    cachedTransporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: config.emailUser,
        pass: config.emailPass, // Sanitized 16-character App Password
      },
      pool: true,
      maxConnections: 3,
      maxMessages: 100,
      rateDelta: 1000,
      rateLimit: 5,
    });
  } else {
    // Custom SMTP server
    cachedTransporter = nodemailer.createTransport({
      host: config.emailHost,
      port: config.emailPort,
      secure: config.isSecure,
      auth: {
        user: config.emailUser,
        pass: config.emailPass,
      },
    });
  }

  lastConfigHash = currentConfigHash;
  return cachedTransporter;
};

/**
 * Diagnostic method to verify Gmail SMTP connection & credentials on startup or request
 */
const verifySmtpConnection = async () => {
  const config = getSmtpConfig();

  if (!config.isConfigured) {
    console.log('\n================================================================');
    console.log('⚠️  [GMAIL SMTP STATUS: NOT CONFIGURED]');
    console.log('EMAIL_USER and/or EMAIL_PASS are currently empty in backend/.env.');
    console.log('Real emails cannot be delivered to Gmail inboxes without credentials.');
    console.log('To enable real delivery:');
    console.log('  1. Enable 2-Step Verification on your Google Account');
    console.log('  2. Generate a 16-character App Password at https://myaccount.google.com/apppasswords');
    console.log('  3. Put EMAIL_USER=your_email@gmail.com and EMAIL_PASS=your_app_password in backend/.env');
    console.log('================================================================\n');
    return {
      success: false,
      isConfigured: false,
      code: 'CONFIG_MISSING',
      message: 'EMAIL_USER or EMAIL_PASS not set in backend/.env',
    };
  }

  try {
    const transporter = getTransporter();
    await transporter.verify();
    console.log('\n================================================================');
    console.log(`✅ [GMAIL SMTP STATUS: CONNECTED & VERIFIED]`);
    console.log(`Authenticated as: ${config.emailUser}`);
    console.log('Real-time emails will be dispatched directly to user inboxes.');
    console.log('================================================================\n');
    return {
      success: true,
      isConfigured: true,
      user: config.emailUser,
      message: 'SMTP connection verified successfully',
    };
  } catch (error) {
    console.error('\n================================================================');
    console.error('❌ [GMAIL SMTP AUTHENTICATION / CONNECTION ERROR]');
    console.error(`Account:       ${config.emailUser}`);
    console.error(`Error Code:    ${error.code || 'UNKNOWN'}`);
    console.error(`Error Message: ${error.message}`);

    if (error.code === 'EAUTH' || (error.response && error.response.includes('535'))) {
      console.error('\n👉 DIAGNOSIS: 535-5.7.8 Bad Credentials (Google Rejected Login)');
      console.error('Possible Causes:');
      console.error('  1. You entered your normal personal Gmail password instead of a Google App Password.');
      console.error('     Google strictly requires an App Password for SMTP access.');
      console.error('  2. 2-Step Verification is turned OFF on your Google account.');
      console.error('  3. The App Password was typed incorrectly or revoked.');
      console.error('Fix: Generate a fresh 16-character App Password at https://myaccount.google.com/apppasswords');
    } else if (error.code === 'ESOCKET' || error.code === 'ETIMEDOUT' || error.code === 'ECONNREFUSED') {
      console.error('\n👉 DIAGNOSIS: Network Connection Failure to smtp.gmail.com');
      console.error('Check your internet connection, proxy, or firewall settings.');
    }
    console.error('================================================================\n');

    return {
      success: false,
      isConfigured: true,
      code: error.code || 'AUTH_ERROR',
      message: error.message,
    };
  }
};

/**
 * Base send email helper with strict acceptance verification and spam prevention
 */
const sendEmail = async ({ to, subject, html, text }) => {
  const config = getSmtpConfig();
  const cleanRecipient = (to || '').trim().toLowerCase();

  // Validate recipient email syntax (RFC 5322 compliant)
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!cleanRecipient || !emailRegex.test(cleanRecipient)) {
    console.error(`❌ [Email Error] Invalid recipient email address: "${to}"`);
    return {
      success: false,
      error: `Invalid recipient email address: "${to}". Please enter a valid email.`,
      code: 'INVALID_RECIPIENT',
    };
  }

  // Handle case where SMTP credentials are not configured in .env
  if (!config.isConfigured) {
    // If running in development / test with mock addresses (e.g. automated test suites), allow mock simulation
    const isMockDomain =
      cleanRecipient.endsWith('@example.com') ||
      cleanRecipient.endsWith('@customer.com') ||
      cleanRecipient.endsWith('@test.local');

    if (isMockDomain && process.env.NODE_ENV !== 'production') {
      console.log(`🧪 [TEST MOCK] Simulated email for test address: ${cleanRecipient}`);
      return {
        success: true,
        simulated: true,
        messageId: `<mock-${Date.now()}@test.local>`,
      };
    }

    // For any real recipient, strictly reject and explain why real email cannot be sent
    console.error(`\n❌ [Email Dispatch Blocked] Cannot send real email to "${cleanRecipient}"`);
    console.error('Reason: EMAIL_USER and EMAIL_PASS are missing in backend/.env.');
    console.error('To fix: Add your Gmail address and 16-character App Password to backend/.env\n');

    return {
      success: false,
      isConfigMissing: true,
      error:
        'Email service is not configured. Please set EMAIL_USER and a 16-character Google App Password in backend/.env to deliver emails to actual addresses.',
      code: 'CONFIG_MISSING',
    };
  }

  try {
    const transporter = getTransporter();

    // From address MUST match authenticated EMAIL_USER to satisfy SPF/DKIM
    const senderName = 'QueueLess Support';
    const mailOptions = {
      from: `"${senderName}" <${config.emailUser}>`,
      to: cleanRecipient,
      replyTo: config.emailUser,
      subject,
      text: text || html.replace(/<[^>]*>?/gm, ''),
      html,
      // High-priority and anti-spam headers
      headers: {
        'X-Priority': '1 (Highest)',
        'X-MSMail-Priority': 'High',
        'Importance': 'high',
        'X-Mailer': 'QueueLess-Notification-Engine',
      },
    };

    console.log(`📤 [Gmail SMTP] Dispatching email to: ${cleanRecipient} | Subject: "${subject}"`);

    const info = await transporter.sendMail(mailOptions);

    // Verify that Gmail accepted the message
    const isAccepted =
      Array.isArray(info.accepted) &&
      info.accepted.map((e) => e.toLowerCase()).includes(cleanRecipient);

    if (!isAccepted) {
      console.error(
        `❌ [Gmail SMTP Rejected] Message was not accepted by Gmail. Rejected list: ${JSON.stringify(
          info.rejected || []
        )}`
      );
      return {
        success: false,
        error: 'Email was rejected by the Gmail mail server.',
        code: 'SMTP_REJECTED',
        rejected: info.rejected,
      };
    }

    console.log(
      `✅ [Gmail SMTP Accepted] Delivered to ${cleanRecipient} | MessageId: ${info.messageId} | Response: ${info.response}`
    );

    return {
      success: true,
      messageId: info.messageId,
      response: info.response,
      accepted: info.accepted,
    };
  } catch (error) {
    console.error(`\n❌ [Gmail SMTP Dispatch Failed] Failed to send email to ${cleanRecipient}`);
    console.error(`Error Code:    ${error.code || 'UNKNOWN'}`);
    console.error(`Error Message: ${error.message}`);

    let userFriendlyMessage = 'Failed to deliver verification email. Please check your email and try again.';

    if (error.code === 'EAUTH' || (error.response && error.response.includes('535'))) {
      console.error('👉 Cause: Google rejected the Gmail App Password. Check backend/.env');
      userFriendlyMessage =
        'Email authentication failed on server. Please ensure EMAIL_PASS in backend/.env is a valid 16-character Google App Password.';
    } else if (error.code === 'ETIMEDOUT' || error.code === 'ECONNECTION') {
      console.error('👉 Cause: Connection timeout to smtp.gmail.com');
      userFriendlyMessage = 'Email service connection timed out. Please try again in a moment.';
    }

    return {
      success: false,
      error: userFriendlyMessage,
      code: error.code || 'DISPATCH_ERROR',
      systemError: error.message,
    };
  }
};

/**
 * 1. Verification Link Email
 */
const sendVerificationEmail = async (email, name, verificationToken) => {
  const verifyUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/verify-email?token=${verificationToken}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <h2 style="color: #2563eb; text-align: center;">Welcome to QueueLess!</h2>
      <p>Hello <strong>${name}</strong>,</p>
      <p>Thank you for registering on QueueLess. Please verify your email address to activate your account and start booking digital tokens.</p>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${verifyUrl}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Verify Email Address</a>
      </div>
      <p style="color: #64748b; font-size: 14px;">Or copy and paste this link in your browser:</p>
      <p style="color: #2563eb; font-size: 13px; word-break: break-all;">${verifyUrl}</p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
      <p style="color: #94a3b8; font-size: 12px; text-align: center;">QueueLess – Real-Time Digital Queue Management</p>
    </div>
  `;
  return sendEmail({
    to: email,
    subject: 'QueueLess - Verify Your Email Address',
    html,
  });
};

/**
 * 2. Password Reset Link Email
 */
const sendPasswordResetEmail = async (email, name, resetToken) => {
  const resetUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <h2 style="color: #dc2626; text-align: center;">Password Reset Request</h2>
      <p>Hello <strong>${name}</strong>,</p>
      <p>You requested a password reset for your QueueLess account. Click the button below to reset your password. This link is valid for 30 minutes.</p>
      <div style="text-align: center; margin: 30px 0;">
        <a href="${resetUrl}" style="background-color: #dc2626; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Reset Password</a>
      </div>
      <p style="color: #64748b; font-size: 14px;">If you did not request this reset, please ignore this email.</p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
      <p style="color: #94a3b8; font-size: 12px; text-align: center;">QueueLess – Real-Time Digital Queue Management</p>
    </div>
  `;
  return sendEmail({
    to: email,
    subject: 'QueueLess - Password Reset Instructions',
    html,
  });
};

/**
 * 3. Successful Token Booking Email
 */
const sendTokenBookingEmail = async (email, name, tokenData) => {
  const { tokenNumber, serviceName, centreName, estimatedWaitMinutes, queuePosition } = tokenData;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <div style="background-color: #2563eb; color: #ffffff; padding: 16px; text-align: center; border-radius: 6px;">
        <h2 style="margin: 0;">Digital Token Confirmed</h2>
      </div>
      <p style="margin-top: 20px;">Hello <strong>${name}</strong>,</p>
      <p>Your digital token has been booked successfully! Here are your queue details:</p>
      
      <div style="background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 8px; padding: 16px; margin: 20px 0; text-align: center;">
        <span style="font-size: 14px; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Your Token Number</span>
        <h1 style="color: #2563eb; font-size: 36px; margin: 8px 0; letter-spacing: 2px;">${tokenNumber}</h1>
        <p style="margin: 4px 0; font-size: 15px;"><strong>Service Centre:</strong> ${centreName}</p>
        <p style="margin: 4px 0; font-size: 15px;"><strong>Service:</strong> ${serviceName}</p>
        <p style="margin: 4px 0; font-size: 15px;"><strong>Current Position:</strong> #${queuePosition}</p>
        <p style="margin: 4px 0; font-size: 15px;"><strong>Estimated Wait:</strong> ~${estimatedWaitMinutes} minutes</p>
      </div>

      <p style="color: #64748b; font-size: 14px;">You can track your live queue position in real-time from your Customer Dashboard.</p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
      <p style="color: #94a3b8; font-size: 12px; text-align: center;">QueueLess – Real-Time Digital Queue Management</p>
    </div>
  `;
  return sendEmail({
    to: email,
    subject: `QueueLess - Token Booked: ${tokenNumber}`,
    html,
  });
};

/**
 * 4. Queue Status Update Email
 */
const sendQueueUpdateEmail = async (email, name, tokenNumber, currentPosition, estimatedWaitMinutes) => {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <h3 style="color: #2563eb; margin-top: 0;">Queue Position Update</h3>
      <p>Hello <strong>${name}</strong>,</p>
      <p>Your queue position has advanced for Token <strong>${tokenNumber}</strong>:</p>
      <ul>
        <li><strong>Current Position:</strong> #${currentPosition}</li>
        <li><strong>Estimated Wait:</strong> ~${estimatedWaitMinutes} minutes</li>
      </ul>
      <p style="color: #64748b; font-size: 14px;">Please be ready at the service centre premises.</p>
    </div>
  `;
  return sendEmail({
    to: email,
    subject: `Queue Update - Token ${tokenNumber}: Position #${currentPosition}`,
    html,
  });
};

/**
 * 5. Turn Approaching Alert Email (3 people ahead)
 */
const sendTurnApproachingEmail = async (email, name, tokenNumber, counterName) => {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 2px solid #eab308; border-radius: 8px; background-color: #fefce8;">
      <h2 style="color: #a16207; text-align: center; margin-top: 0;">⚡ Your Turn is Approaching!</h2>
      <p>Hello <strong>${name}</strong>,</p>
      <p>Your token <strong>${tokenNumber}</strong> is coming up next!</p>
      <div style="background: #ffffff; border: 1px solid #fde047; padding: 14px; border-radius: 6px; text-align: center; margin: 16px 0;">
        <p style="margin: 0; font-size: 16px; font-weight: bold; color: #854d0e;">
          Please proceed immediately to ${counterName || 'your assigned counter'}.
        </p>
      </div>
      <p style="font-size: 13px; color: #713f12;">Have your digital token QR code ready on your phone screen.</p>
    </div>
  `;
  return sendEmail({
    to: email,
    subject: `⚡ Your Turn is Approaching! Token: ${tokenNumber}`,
    html,
  });
};

/**
 * 6. Token Cancellation Email
 */
const sendTokenCancellationEmail = async (email, name, tokenNumber, reason) => {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #f87171; border-radius: 8px;">
      <h3 style="color: #dc2626; margin-top: 0;">Token Cancelled</h3>
      <p>Hello <strong>${name}</strong>,</p>
      <p>Your token <strong>${tokenNumber}</strong> has been cancelled.</p>
      ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ''}
      <p style="color: #64748b; font-size: 14px;">You can book a new token at any time through the QueueLess portal.</p>
    </div>
  `;
  return sendEmail({
    to: email,
    subject: `QueueLess - Token Cancelled: ${tokenNumber}`,
    html,
  });
};

/**
 * 7. Service Completion & Feedback Request Email
 */
const sendServiceCompletedEmail = async (email, name, tokenNumber, centreName) => {
  const feedbackUrl = `${process.env.CLIENT_URL || 'http://localhost:3000'}/customer/history`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #86efac; border-radius: 8px;">
      <h2 style="color: #15803d; text-align: center;">Service Completed</h2>
      <p>Hello <strong>${name}</strong>,</p>
      <p>Thank you for visiting <strong>${centreName}</strong>. Your token <strong>${tokenNumber}</strong> has been marked as completed.</p>
      <p>We value your feedback! Please take 30 seconds to rate your experience:</p>
      <div style="text-align: center; margin: 25px 0;">
        <a href="${feedbackUrl}" style="background-color: #15803d; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Rate Service</a>
      </div>
      <hr style="border: none; border-top: 1px solid #dcfce7; margin: 20px 0;">
      <p style="color: #94a3b8; font-size: 12px; text-align: center;">QueueLess – Real-Time Digital Queue Management</p>
    </div>
  `;
  return sendEmail({
    to: email,
    subject: `Service Completed - Token ${tokenNumber}`,
    html,
  });
};

module.exports = {
  getSmtpConfig,
  verifySmtpConnection,
  sendEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendTokenBookingEmail,
  sendQueueUpdateEmail,
  sendTurnApproachingEmail,
  sendTokenCancellationEmail,
  sendServiceCompletedEmail,
};
