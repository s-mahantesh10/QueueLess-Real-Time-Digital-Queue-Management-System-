/**
 * SMTP Diagnostic & Verification Utility
 * 
 * Usage:
 *   node backend/scripts/testSmtpConnection.js [optional_test_recipient_email]
 * 
 * Example:
 *   node backend/scripts/testSmtpConnection.js pikachu143184@gmail.com
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const {
  getSmtpConfig,
  verifySmtpConnection,
  sendEmail,
} = require('../services/emailService');

async function runSmtpDiagnostic() {
  console.log('================================================================');
  console.log('🔍 QUEUELESS GMAIL SMTP DIAGNOSTIC & VERIFICATION SUITE');
  console.log('================================================================\n');

  const config = getSmtpConfig();

  console.log('1. ENVIRONMENT CONFIGURATION CHECK:');
  console.log(`   - EMAIL_HOST:   ${config.emailHost}`);
  console.log(`   - EMAIL_PORT:   ${config.emailPort}`);
  console.log(`   - EMAIL_SECURE: ${config.isSecure}`);
  console.log(`   - EMAIL_USER:   ${config.emailUser || '(NOT SET - EMPTY)'}`);
  console.log(
    `   - EMAIL_PASS:   ${
      config.emailPass
        ? `[MASKED] (${config.emailPass.length} characters, whitespace stripped)`
        : '(NOT SET - EMPTY)'
    }`
  );
  console.log(`   - Is Gmail:     ${config.isGmail ? 'YES' : 'NO'}`);
  console.log(`   - Configured:   ${config.isConfigured ? 'YES' : 'NO'}`);

  if (config.isConfigured && config.isGmail) {
    if (config.emailPass.length !== 16) {
      console.log(
        `\n⚠️  WARNING: EMAIL_PASS is ${config.emailPass.length} characters long. Standard Google App Passwords are exactly 16 letters.`
      );
      console.log(
        '   Ensure you generated an App Password from https://myaccount.google.com/apppasswords and NOT your standard login password.'
      );
    } else {
      console.log('   ✅ App Password format matches expected 16-character pattern.');
    }
  }

  console.log('\n2. SMTP SERVER CONNECTION & AUTHENTICATION TEST:');
  const verifyResult = await verifySmtpConnection();

  const targetEmail = process.argv[2];

  if (targetEmail) {
    console.log(`\n3. LIVE EMAIL DISPATCH TEST TO: "${targetEmail}"`);
    console.log('   Sending diagnostic test email...');

    const sendResult = await sendEmail({
      to: targetEmail,
      subject: 'QueueLess SMTP Connection Test',
      text: 'Your QueueLess Gmail SMTP configuration is working properly.',
      html: '<p>Your <strong>QueueLess</strong> Gmail SMTP configuration is working properly.</p>',
    });

    if (sendResult.success) {
      console.log('\n================================================================');
      console.log('🎉 LIVE EMAIL DELIVERY TEST: SUCCESSFUL!');
      console.log(`Recipient:   ${targetEmail}`);
      console.log(`MessageId:   ${sendResult.messageId}`);
      console.log(`Response:    ${sendResult.response || 'Accepted by Gmail SMTP'}`);
      console.log('Please check your Gmail inbox and Spam folder on phone and desktop.');
      console.log('================================================================\n');
    } else {
      console.error('\n================================================================');
      console.error('❌ LIVE EMAIL DELIVERY TEST: FAILED!');
      console.error(`Error Code:    ${sendResult.code}`);
      console.error(`Error Message: ${sendResult.error}`);
      if (sendResult.systemError) {
        console.error(`System Detail: ${sendResult.systemError}`);
      }
      console.error('================================================================\n');
    }
  } else {
    console.log('\n(Pass an email argument to test live dispatch: node backend/scripts/testSmtpConnection.js user@gmail.com)\n');
  }

  return verifyResult;
}

runSmtpDiagnostic()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Unexpected Diagnostic Error:', err);
    process.exit(1);
  });
