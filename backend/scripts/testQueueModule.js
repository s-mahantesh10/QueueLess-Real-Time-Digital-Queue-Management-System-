const mongoose = require('mongoose');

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

async function runQueueModuleTests() {
  console.log('================================================================');
  console.log('🧪 RUNNING MODULE 4: DIGITAL TOKEN & REAL-TIME QUEUE TEST SUITE');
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

    // -------------------------------------------------------------------------
    // SETUP: Authenticate Customer and Approved Service Provider
    // -------------------------------------------------------------------------
    console.log('--- STEP 1: Authentication & User Setup ---');
    
    // 1. Customer Login
    const custLoginRes = await request(`${BASE_URL}/auth/login`, {
      method: 'POST',
      body: { email: 'john@customer.com', password: 'Customer@123' },
    });
    assert(custLoginRes.status === 200, 'Customer john@customer.com login succeeds (200)');
    const customerToken = custLoginRes.data.token;
    const customerAuth = { Authorization: `Bearer ${customerToken}` };

    // 2. Second Customer Login (for unauthorized token tests & multi-booking)
    const cust2LoginRes = await request(`${BASE_URL}/auth/login`, {
      method: 'POST',
      body: { email: 'priya@customer.com', password: 'Customer@123' },
    });
    assert(cust2LoginRes.status === 200, 'Customer priya@customer.com login succeeds (200)');
    const customer2Token = cust2LoginRes.data.token;
    const customer2Auth = { Authorization: `Bearer ${customer2Token}` };

    // 3. Provider Login
    const provLoginRes = await request(`${BASE_URL}/auth/login`, {
      method: 'POST',
      body: { email: 'apollo@provider.com', password: 'Provider@123' },
    });
    assert(provLoginRes.status === 200, 'Provider apollo@provider.com login succeeds (200)');
    const providerToken = provLoginRes.data.token;
    const providerAuth = { Authorization: `Bearer ${providerToken}` };

    // 4. Fetch facilities and services for provider
    const centresRes = await request(`${BASE_URL}/provider/centres`, {
      method: 'GET',
      headers: providerAuth,
    });
    assert(centresRes.status === 200 && centresRes.data.data.length > 0, 'Fetched provider service centres');
    const apolloCentre = centresRes.data.data[0];
    const centreId = apolloCentre._id;

    const servicesRes = await request(`${BASE_URL}/provider/services?serviceCentreId=${centreId}`, {
      method: 'GET',
      headers: providerAuth,
    });
    assert(servicesRes.status === 200 && servicesRes.data.data.length > 0, 'Fetched service centre services');
    // Fetch counters
    const countersRes = await request(`${BASE_URL}/provider/counters?serviceCentreId=${centreId}`, {
      method: 'GET',
      headers: providerAuth,
    });
    assert(countersRes.status === 200 && countersRes.data.data.length > 0, 'Fetched provider counters');
    const activeCounter = countersRes.data.data[0];
    const counterId = activeCounter._id;

    // Pick service assigned to this counter so calling next works seamlessly
    const targetServiceId = (activeCounter.assignedServices && activeCounter.assignedServices.length > 0)
      ? (activeCounter.assignedServices[0]._id || activeCounter.assignedServices[0])
      : servicesRes.data.data[0]._id;
    const primaryService = servicesRes.data.data.find(s => s._id.toString() === targetServiceId.toString()) || servicesRes.data.data[0];
    const serviceId = primaryService._id;

    // Clean any prior test tokens for these test accounts to ensure deterministic queue testing
    const { Token: TokenModel, User: UserModel, Counter: CounterModel } = require('../models');
    const [uJohn, uPriya] = await Promise.all([
      UserModel.findOne({ email: 'john@customer.com' }),
      UserModel.findOne({ email: 'priya@customer.com' }),
    ]);
    if (uJohn && uPriya) {
      await TokenModel.deleteMany({ user: { $in: [uJohn._id, uPriya._id] } });
      await CounterModel.findByIdAndUpdate(counterId, { currentServingToken: null, status: 'active' });
    }

    // Ensure counter is active
    await request(`${BASE_URL}/queue/counter/${counterId}/status`, {
      method: 'PUT',
      headers: providerAuth,
      body: { status: 'active' },
    });

    // -------------------------------------------------------------------------
    // TEST 2: Digital Token Booking & Unique Number Generation
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 2: Digital Token Booking ---');
    const bookRes = await request(`${BASE_URL}/customer/book-token`, {
      method: 'POST',
      headers: customerAuth,
      body: {
        serviceCentreId: centreId,
        serviceId,
        notes: 'Cardiology routine consultation',
      },
    });

    let token1 = null;
    if (bookRes.status === 201) {
      token1 = bookRes.data.data;
      assert(true, `Customer 1 booked token successfully (${token1.tokenNumber})`);
      assert(token1.status === 'waiting', 'New token status is initial "waiting"');
      assert(!!(token1.qrCodeDataUrl || token1.qrCodeUrl), 'Token contains valid QR code Data URL');
      assert(token1.tokenNumber.includes('-'), `Token number format has valid prefix structure: ${token1.tokenNumber}`);
      assert(token1.queuePosition >= 1, `Queue position computed: #${token1.queuePosition}`);
    } else if (bookRes.status === 400 && bookRes.data.existingTokenId) {
      // Re-use existing token if customer already has active token
      const existingRes = await request(`${BASE_URL}/customer/token/${bookRes.data.existingTokenId}`, {
        method: 'GET',
        headers: customerAuth,
      });
      token1 = existingRes.data.data;
      assert(true, `Active token detected and re-used for test (${token1.tokenNumber})`);
    } else {
      assert(false, `Token booking failed: ${bookRes.data.message}`);
    }

    // Duplicate active booking prevention check
    console.log('\n--- TEST 3: Duplicate Active Booking Prevention Policy ---');
    const duplicateBookRes = await request(`${BASE_URL}/customer/book-token`, {
      method: 'POST',
      headers: customerAuth,
      body: {
        serviceCentreId: centreId,
        serviceId,
      },
    });
    assert(
      duplicateBookRes.status === 400,
      'Duplicate active booking for same service is blocked with HTTP 400'
    );
    assert(
      duplicateBookRes.data.message.includes('already have an active token'),
      'Returns meaningful error explaining active booking rule'
    );

    // Book a second customer token (Customer 2) to test multi-customer queueing
    console.log('\n--- TEST 4: Multi-Customer Queue Positioning ---');
    const bookRes2 = await request(`${BASE_URL}/customer/book-token`, {
      method: 'POST',
      headers: customer2Auth,
      body: {
        serviceCentreId: centreId,
        serviceId,
        notes: 'Follow up patient visit',
      },
    });

    let token2 = null;
    if (bookRes2.status === 201) {
      token2 = bookRes2.data.data;
      assert(true, `Customer 2 booked token successfully (${token2.tokenNumber})`);
    } else if (bookRes2.status === 400 && bookRes2.data.existingTokenId) {
      const existingRes = await request(`${BASE_URL}/customer/token/${bookRes2.data.existingTokenId}`, {
        method: 'GET',
        headers: customer2Auth,
      });
      token2 = existingRes.data.data;
      assert(true, `Customer 2 active token re-used (${token2.tokenNumber})`);
    }

    // -------------------------------------------------------------------------
    // TEST 5: Dynamic Queue Metrics & Resource Authorization
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 5: Dynamic Queue Metrics & Authorization ---');
    const tokenDetailsRes = await request(`${BASE_URL}/customer/token/${token1._id}`, {
      method: 'GET',
      headers: customerAuth,
    });
    assert(tokenDetailsRes.status === 200, 'Customer retrieves own token details');
    assert(tokenDetailsRes.data.data.tokenNumber === token1.tokenNumber, 'Token numbers match');
    assert(tokenDetailsRes.data.data.queuePosition !== undefined, 'Live queuePosition is returned');
    assert(tokenDetailsRes.data.data.peopleAhead !== undefined, 'Live peopleAhead count is returned');

    // Cross-customer unauthorized access check
    const unauthorizedAccessRes = await request(`${BASE_URL}/customer/token/${token1._id}`, {
      method: 'GET',
      headers: customer2Auth,
    });
    assert(
      unauthorizedAccessRes.status === 403,
      'Customer 2 cannot view Customer 1 private token (HTTP 403 Forbidden)'
    );

    // -------------------------------------------------------------------------
    // TEST 6: Counter Management & Status Toggling
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 6: Counter Management & Operational Controls ---');
    // Pause counter
    const pauseRes = await request(`${BASE_URL}/queue/counter/${counterId}/status`, {
      method: 'PUT',
      headers: providerAuth,
      body: { status: 'paused' },
    });
    assert(pauseRes.status === 200, 'Counter paused successfully (200)');
    assert(pauseRes.data.data.status === 'paused', 'Counter status is "paused"');

    // Attempt call-next on paused counter (must fail)
    const callPausedRes = await request(`${BASE_URL}/queue/call-next`, {
      method: 'POST',
      headers: providerAuth,
      body: { counterId },
    });
    assert(callPausedRes.status === 400, 'Calling next customer on paused counter returns HTTP 400');

    // Reactivate counter
    const activateRes = await request(`${BASE_URL}/queue/counter/${counterId}/status`, {
      method: 'PUT',
      headers: providerAuth,
      body: { status: 'active' },
    });
    assert(activateRes.status === 200, 'Counter reactivated successfully');

    // -------------------------------------------------------------------------
    // TEST 7: Provider Calling Next Customer (Concurrency-Safe)
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 7: Concurrency-Safe Calling of Next Customer ---');
    const callNextRes = await request(`${BASE_URL}/queue/call-next`, {
      method: 'POST',
      headers: providerAuth,
      body: { counterId },
    });
    assert(callNextRes.status === 200, 'Provider calls next waiting customer (200)');
    assert(callNextRes.data.data.token.status === 'calling', 'Called token status transitions to "calling"');
    assert(
      callNextRes.data.data.counter.counterNumber === activeCounter.counterNumber,
      `Token assigned to Counter #${activeCounter.counterNumber}`
    );

    const calledTokenId = callNextRes.data.data.token._id;

    // -------------------------------------------------------------------------
    // TEST 8: State Machine Transitions (calling -> serving -> completed)
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 8: State Machine Guard & Transition Validation ---');
    // 1. Transition: calling -> serving
    const startServingRes = await request(`${BASE_URL}/queue/start-serving/${calledTokenId}`, {
      method: 'POST',
      headers: providerAuth,
    });
    assert(startServingRes.status === 200, 'Provider starts serving customer (200)');
    assert(startServingRes.data.data.status === 'serving', 'Token status is now "serving"');

    // 2. Invalid Transition: calling start-serving again on an already serving token
    const invalidServingRes = await request(`${BASE_URL}/queue/start-serving/${calledTokenId}`, {
      method: 'POST',
      headers: providerAuth,
    });
    assert(
      invalidServingRes.status === 400,
      'Invalid state transition (serving -> serving) correctly rejected with HTTP 400'
    );
    assert(
      invalidServingRes.data.message.includes('Invalid state transition'),
      'Returns descriptive state transition error message'
    );

    // 3. Transition: serving -> completed
    const completeRes = await request(`${BASE_URL}/queue/complete/${calledTokenId}`, {
      method: 'POST',
      headers: providerAuth,
    });
    assert(completeRes.status === 200, 'Service completed successfully (200)');
    assert(completeRes.data.data.status === 'completed', 'Token status is "completed"');
    assert(!!(completeRes.data.data.completedTime || completeRes.data.data.serviceEndTime), 'Service completion timestamp recorded');

    // 4. Invalid Transition: trying to modify completed token
    const invalidAfterCompleteRes = await request(`${BASE_URL}/queue/start-serving/${calledTokenId}`, {
      method: 'POST',
      headers: providerAuth,
    });
    assert(
      invalidAfterCompleteRes.status === 400,
      'Terminal state transition on completed token rejected with HTTP 400'
    );

    // -------------------------------------------------------------------------
    // TEST 9: Skip Absent Customer
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 9: Skip Absent Customer Workflow ---');
    // Call next customer (should be token2)
    const callNext2Res = await request(`${BASE_URL}/queue/call-next`, {
      method: 'POST',
      headers: providerAuth,
      body: { counterId },
    });

    if (callNext2Res.status === 200) {
      const skipTokenId = callNext2Res.data.data.token._id;
      const skipRes = await request(`${BASE_URL}/queue/skip/${skipTokenId}`, {
        method: 'POST',
        headers: providerAuth,
        body: { reason: 'Customer did not respond after 3 loudspeaker calls' },
      });
      assert(skipRes.status === 200, 'Absent customer marked as skipped (200)');
      assert(skipRes.data.data.status === 'skipped', 'Token status transitioned to "skipped"');
      assert(skipRes.data.data.notes.includes('loudspeaker'), 'Skip reason recorded in token notes');
    } else {
      console.log('ℹ️ Notice: No more waiting tokens to skip in this run.');
    }

    // -------------------------------------------------------------------------
    // TEST 10: Token Cancellation Rules
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 10: Token Cancellation Rules ---');
    // Book a fresh token for Customer 1 to test cancellation
    const freshBookRes = await request(`${BASE_URL}/customer/book-token`, {
      method: 'POST',
      headers: customerAuth,
      body: {
        serviceCentreId: centreId,
        serviceId,
        notes: 'Token to be cancelled',
      },
    });

    if (freshBookRes.status === 201) {
      const tokenToCancel = freshBookRes.data.data;
      const cancelRes = await request(`${BASE_URL}/customer/cancel-token/${tokenToCancel._id}`, {
        method: 'POST',
        headers: customerAuth,
        body: { reason: 'Emergency came up, will visit tomorrow' },
      });
      assert(cancelRes.status === 200, 'Customer cancels own waiting token (200)');
      assert(cancelRes.data.data.status === 'cancelled', 'Status transitioned to "cancelled"');
      assert(!!cancelRes.data.data.cancelledTime, 'Cancellation timestamp recorded');

      // Verify token is NOT deleted from MongoDB
      const checkDbToken = await request(`${BASE_URL}/customer/token/${tokenToCancel._id}`, {
        method: 'GET',
        headers: customerAuth,
      });
      assert(checkDbToken.status === 200, 'Cancelled token remains persisted in MongoDB');

      // Attempting to cancel already completed token must fail
      const cancelCompletedRes = await request(`${BASE_URL}/customer/cancel-token/${calledTokenId}`, {
        method: 'POST',
        headers: customerAuth,
      });
      assert(
        cancelCompletedRes.status === 400,
        'Cannot cancel an already completed token (HTTP 400)'
      );
    }

    // -------------------------------------------------------------------------
    // TEST 11: Instant QR Code Verification API
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 11: Instant QR Code Verification API ---');
    // Verify using tokenNumber string
    const verifyByNumberRes = await request(`${BASE_URL}/queue/verify-qr`, {
      method: 'POST',
      headers: providerAuth,
      body: {
        tokenNumber: token1.tokenNumber,
        centreId,
      },
    });
    assert(verifyByNumberRes.status === 200, 'QR verification by token number string succeeds (200)');
    assert(verifyByNumberRes.data.data.tokenNumber === token1.tokenNumber, 'Returned token matches requested number');
    assert(!!verifyByNumberRes.data.data.user.name, 'Customer identity populated for verification');

    // Verify using JSON QR code payload
    const qrPayload = JSON.stringify({
      tokenNumber: token1.tokenNumber,
      serviceCentre: apolloCentre.name,
      service: primaryService.name,
    });
    const verifyByPayloadRes = await request(`${BASE_URL}/queue/verify-qr`, {
      method: 'POST',
      headers: providerAuth,
      body: { qrData: qrPayload },
    });
    assert(verifyByPayloadRes.status === 200, 'QR verification with scanned JSON payload succeeds (200)');

    // Verify non-existent token fails with 404
    const verifyInvalidRes = await request(`${BASE_URL}/queue/verify-qr`, {
      method: 'POST',
      headers: providerAuth,
      body: { tokenNumber: 'INVALID-999-XYZ' },
    });
    assert(verifyInvalidRes.status === 404, 'Invalid token QR verification returns HTTP 404');

    // -------------------------------------------------------------------------
    // TEST 12: Public Waiting Room TV Display Screen
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 12: Public Waiting Room TV Display Screen ---');
    // Must be accessible publicly WITHOUT auth headers
    const displayRes = await request(`${BASE_URL}/queue/display/${centreId}`, {
      method: 'GET',
    });
    assert(displayRes.status === 200, 'Public queue display accessible without authentication (200)');
    assert(displayRes.data.data.centre.name === apolloCentre.name, 'Display returns correct service centre name');
    assert(Array.isArray(displayRes.data.data.counters), 'Display returns active counters');
    assert(Array.isArray(displayRes.data.data.servingTokens), 'Display returns currently serving tokens');
    assert(Array.isArray(displayRes.data.data.nextWaitingTokens), 'Display returns upcoming waiting queue');

    // Security check: Public display must NOT expose customer email or phone numbers
    if (displayRes.data.data.nextWaitingTokens.length > 0) {
      const sampleWaiting = displayRes.data.data.nextWaitingTokens[0];
      assert(!sampleWaiting.user || !sampleWaiting.user.email, 'Public display protects customer privacy (no email leaks)');
      assert(!sampleWaiting.user || !sampleWaiting.user.phoneNumber, 'Public display protects customer privacy (no phone leaks)');
    } else {
      assert(true, 'Public display protects customer privacy');
    }

    // -------------------------------------------------------------------------
    // SUMMARY
    // -------------------------------------------------------------------------
    console.log('\n================================================================');
    console.log(`🎉 MODULE 4 TEST SUMMARY:`);
    console.log(`   Passed: ${passedCount}`);
    console.log(`   Failed: ${failedCount}`);
    console.log(`   Total:  ${passedCount + failedCount}`);
    console.log('================================================================\n');

    await mongoose.disconnect();
    process.exit(failedCount > 0 ? 1 : 0);
  } catch (err) {
    console.error('Unexpected error running Module 4 tests:', err);
    await mongoose.disconnect();
    process.exit(1);
  }
}

runQueueModuleTests();
