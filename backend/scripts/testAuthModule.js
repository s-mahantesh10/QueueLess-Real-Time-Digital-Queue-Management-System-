const mongoose = require('mongoose');
const { User, ServiceProvider } = require('../models');

const BASE_URL = 'http://localhost:5000/api';

async function request(url, options = {}) {
  const { headers, body, ...restOptions } = options;
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    ...restOptions,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  return {
    status: res.status,
    ok: res.ok,
    data,
  };
}

async function runAuthTests() {
  console.log('================================================================');
  console.log('🧪 RUNNING MODULE 2: AUTH & AUTHORIZATION TEST SUITE');
  console.log('================================================================\n');

  let passedCount = 0;
  let failedCount = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`✅ PASS: ${message}`);
      passedCount++;
    } else {
      console.error(`❌ FAIL: ${message}`);
      failedCount++;
    }
  }

  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/queueless_db');

    const testCustomerEmail = `test_customer_${Date.now()}@example.com`;
    const testProviderEmail = `test_provider_${Date.now()}@example.com`;

    // -------------------------------------------------------------
    // TEST 1: Customer Registration
    // -------------------------------------------------------------
    console.log('--- TEST 1: Customer Registration ---');
    const custRegRes = await request(`${BASE_URL}/auth/register`, {
      method: 'POST',
      body: {
        name: 'Test Customer Rohit',
        email: testCustomerEmail,
        phoneNumber: '+91 9988776655',
        password: 'Password@123',
        role: 'customer',
      },
    });

    assert(custRegRes.status === 201, 'Customer registration returns HTTP 201');
    assert(custRegRes.data.success === true, 'Response success is true');
    assert(custRegRes.data.user.role === 'customer', 'Role is correctly assigned as customer');
    assert(custRegRes.data.user.isEmailVerified === true, 'New customer is immediately active without OTP');
    assert(!!custRegRes.data.token, 'JWT Token is generated and returned');

    const customerToken = custRegRes.data.token;

    // -------------------------------------------------------------
    // TEST 3: Service Provider Registration & PENDING Status Guard
    // -------------------------------------------------------------
    console.log('\n--- TEST 3: Service Provider Registration & Pending Guard ---');
    const provRegRes = await request(`${BASE_URL}/auth/register`, {
      method: 'POST',
      body: {
        name: 'Dr. Sarah Connor',
        email: testProviderEmail,
        phoneNumber: '+91 9911223344',
        password: 'Provider@123',
        role: 'service_provider',
        organizationName: 'Apex Health Multi-Speciality Clinic',
        category: 'hospital',
        registrationNumber: 'HOSP-APEX-2026',
      },
    });

    assert(provRegRes.status === 201, 'Provider registration returns HTTP 201');
    assert(provRegRes.data.provider.approvalStatus === 'pending', 'Newly registered provider is strictly in PENDING status');

    const providerToken = provRegRes.data.token;
    const providerId = provRegRes.data.provider.id;

    // -------------------------------------------------------------
    // TEST 4: Pending Provider Access Restriction
    // -------------------------------------------------------------
    console.log('\n--- TEST 4: Pending Provider Access Restriction ---');
    const pendingAccessRes = await request(`${BASE_URL}/provider/services`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${providerToken}` },
    });
    assert(pendingAccessRes.status === 403, 'Pending provider gets HTTP 403 Forbidden on operational endpoints');
    assert(pendingAccessRes.data.isPendingApproval === true, 'Returns isPendingApproval: true flag for UI redirect');

    // -------------------------------------------------------------
    // TEST 5: Customer Unauthorized Access Guard
    // -------------------------------------------------------------
    console.log('\n--- TEST 5: Role-based Authorization Guard ---');
    const custAdminRes = await request(`${BASE_URL}/admin/providers`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert(custAdminRes.status === 403, 'Customer gets HTTP 403 Forbidden accessing admin endpoints');

    const custProvRes = await request(`${BASE_URL}/provider/services`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    assert(custProvRes.status === 403, 'Customer gets HTTP 403 Forbidden accessing provider endpoints');

    // -------------------------------------------------------------
    // TEST 6: Admin Login & Provider Approval Flow
    // -------------------------------------------------------------
    console.log('\n--- TEST 6: Admin Login & Provider Approval ---');
    const adminLoginRes = await request(`${BASE_URL}/auth/login`, {
      method: 'POST',
      body: {
        email: 'admin@queueless.com',
        password: 'Admin@123456',
      },
    });

    assert(adminLoginRes.status === 200, 'Admin login succeeds with HTTP 200');
    assert(adminLoginRes.data.user.role === 'admin', 'Admin user has role admin');
    const adminToken = adminLoginRes.data.token;

    // Admin approves the pending provider
    const approveRes = await request(`${BASE_URL}/admin/providers/${providerId}/status`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { status: 'approved' },
    });

    assert(approveRes.status === 200, 'Admin successfully approves provider');
    assert(approveRes.data.data.approvalStatus === 'approved', 'Provider status updated to approved');

    // Provider now calls operational endpoint again
    const servicesRes = await request(`${BASE_URL}/provider/services`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${providerToken}` },
    });
    assert(servicesRes.status === 200, 'Approved provider can now access operational services successfully');

    // -------------------------------------------------------------
    // TEST 7: Invalid Credentials
    // -------------------------------------------------------------
    console.log('\n--- TEST 7: Invalid Credentials Check ---');
    const invalidLoginRes = await request(`${BASE_URL}/auth/login`, {
      method: 'POST',
      body: {
        email: 'admin@queueless.com',
        password: 'WrongPassword999!',
      },
    });
    assert(invalidLoginRes.status === 401, 'Wrong password returns HTTP 401 Unauthorized');
    assert(invalidLoginRes.data.message === 'Invalid email or password.', 'Error message is generic and secure');

    // -------------------------------------------------------------
    // TEST 8: Password Reset Flow
    // -------------------------------------------------------------
    console.log('\n--- TEST 8: Password Reset Flow ---');
    const forgotRes = await request(`${BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      body: { email: testCustomerEmail },
    });
    assert(forgotRes.status === 200, 'Forgot password returns HTTP 200');

    // Set known reset token (no OTP)
    const resetUser = await User.findOne({ email: testCustomerEmail });
    const resetTokenRaw = resetUser.generateResetPasswordToken();
    await resetUser.save();

    const resetRes = await request(`${BASE_URL}/auth/reset-password`, {
      method: 'POST',
      body: {
        token: resetTokenRaw,
        newPassword: 'BrandNewPassword@456',
      },
    });
    assert(resetRes.status === 200, 'Password reset with token returns HTTP 200');

    // Verify login with new password
    const newLoginRes = await request(`${BASE_URL}/auth/login`, {
      method: 'POST',
      body: {
        email: testCustomerEmail,
        password: 'BrandNewPassword@456',
      },
    });
    assert(newLoginRes.status === 200, 'Login with new password succeeds');

    // Verify old password fails
    const oldLoginRes = await request(`${BASE_URL}/auth/login`, {
      method: 'POST',
      body: {
        email: testCustomerEmail,
        password: 'Password@123',
      },
    });
    assert(oldLoginRes.status === 401, 'Old password fails with HTTP 401');

    console.log('\n================================================================');
    console.log(`🏁 TEST RESULTS: ${passedCount} PASSED, ${failedCount} FAILED`);
    console.log('================================================================\n');

    process.exit(failedCount > 0 ? 1 : 0);
  } catch (error) {
    console.error('Fatal test error:', error);
    process.exit(1);
  }
}

runAuthTests();
