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

async function runCustomerTests() {
  console.log('================================================================');
  console.log('🧪 RUNNING MODULE 3: CUSTOMER & SERVICE DISCOVERY TEST SUITE');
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

    // -------------------------------------------------------------
    // TEST 1: Customer Authentication & Token Retrieval
    // -------------------------------------------------------------
    console.log('--- TEST 1: Customer Login & Session ---');
    const loginRes = await request(`${BASE_URL}/auth/login`, {
      method: 'POST',
      body: {
        email: 'john@customer.com',
        password: 'Customer@123',
      },
    });

    assert(loginRes.status === 200, 'Customer login succeeds with HTTP 200');
    assert(loginRes.data.user.role === 'customer', 'User role is customer');
    assert(!!loginRes.data.token, 'JWT Token is returned');

    const customerToken = loginRes.data.token;
    const authHeader = { Authorization: `Bearer ${customerToken}` };

    // -------------------------------------------------------------
    // TEST 2: Customer Dashboard Metrics & Recent Activity
    // -------------------------------------------------------------
    console.log('\n--- TEST 2: Customer Dashboard API ---');
    const dashRes = await request(`${BASE_URL}/customer/dashboard`, {
      method: 'GET',
      headers: authHeader,
    });

    assert(dashRes.status === 200, 'Customer dashboard returns HTTP 200');
    assert(dashRes.data.success === true, 'Response success is true');
    assert(dashRes.data.data.stats !== undefined, 'Dashboard contains stats object');
    assert(dashRes.data.data.stats.totalBookings >= 0, 'Total bookings count is provided');
    assert(Array.isArray(dashRes.data.data.activeTokens), 'Active tokens array is returned');
    assert(Array.isArray(dashRes.data.data.recentBookings), 'Recent bookings list is returned');
    assert(Array.isArray(dashRes.data.data.recentNotifications), 'Recent notifications list is returned');

    // -------------------------------------------------------------
    // TEST 3: Service Discovery, Category & City Filtering
    // -------------------------------------------------------------
    console.log('\n--- TEST 3: Service Discovery & Search Filters ---');

    // 3a. Search all service centres
    const allCentresRes = await request(`${BASE_URL}/service-centres`, {
      method: 'GET',
    });
    assert(allCentresRes.status === 200, 'Discovery returns HTTP 200');
    assert(allCentresRes.data.count > 0, 'Finds verified service centres in database');

    const firstCentre = allCentresRes.data.data.find((c) => (c.servicesCount || 0) > 0) || allCentresRes.data.data[0];
    const testCentreId = firstCentre._id;

    // 3b. Search by facility / organization name
    const searchRes = await request(`${BASE_URL}/service-centres?search=Apollo`, {
      method: 'GET',
    });
    assert(searchRes.status === 200, 'Search query returns HTTP 200');
    assert(searchRes.data.data.length > 0, 'Search by keyword "Apollo" returns matching centres');
    assert(searchRes.data.data[0].name.toLowerCase().includes('apollo'), 'Result name contains "Apollo"');

    // 3c. Filter by Category
    const catRes = await request(`${BASE_URL}/service-centres?category=hospital`, {
      method: 'GET',
    });
    assert(catRes.status === 200, 'Category filter returns HTTP 200');
    assert(catRes.data.data.every((c) => c.category === 'hospital'), 'All results belong to hospital category');

    // 3d. Filter by City
    const cityRes = await request(`${BASE_URL}/service-centres?city=Bengaluru`, {
      method: 'GET',
    });
    assert(cityRes.status === 200, 'City filter returns HTTP 200');
    assert(cityRes.data.data.length > 0, 'Finds centres in Bengaluru');

    // 3e. Distance Calculation with User Coordinates
    const geoRes = await request(`${BASE_URL}/service-centres?lat=12.9716&lng=77.5946&sortBy=distance`, {
      method: 'GET',
    });
    assert(geoRes.status === 200, 'Geo-location search returns HTTP 200');
    assert(geoRes.data.data[0].distanceKm !== null, 'Calculates distanceKm using GPS coordinates');
    assert(typeof geoRes.data.data[0].distanceKm === 'number', 'distanceKm is a valid number');

    // 3f. Filter Metadata Endpoint
    const metaRes = await request(`${BASE_URL}/service-centres/meta/filters`, {
      method: 'GET',
    });
    assert(metaRes.status === 200, 'Filter metadata returns HTTP 200');
    assert(Array.isArray(metaRes.data.data.cities), 'Cities metadata is returned');
    assert(Array.isArray(metaRes.data.data.categories), 'Categories metadata is returned');

    // -------------------------------------------------------------
    // TEST 4: Service Centre Details & Operating Hours
    // -------------------------------------------------------------
    console.log('\n--- TEST 4: Service Centre Details, Services & Queue Info ---');
    const centreDetailsRes = await request(`${BASE_URL}/service-centres/${testCentreId}`, {
      method: 'GET',
    });

    assert(centreDetailsRes.status === 200, 'Centre details endpoint returns HTTP 200');
    assert(centreDetailsRes.data.data.name !== undefined, 'Returns centre name');
    assert(centreDetailsRes.data.data.operatingHours !== undefined, 'Returns operating hours schedule');
    assert(typeof centreDetailsRes.data.data.isOpenNow === 'boolean', 'Computes live isOpenNow flag');
    assert(Array.isArray(centreDetailsRes.data.data.services), 'Returns available services list');
    assert(centreDetailsRes.data.data.services.length > 0, 'Centre offers active services for booking');
    assert(centreDetailsRes.data.data.services[0].estimatedDurationMinutes > 0, 'Service provides estimated duration');
    assert(centreDetailsRes.data.data.queueInfo !== undefined, 'Returns real-time queue load metrics');
    assert(typeof centreDetailsRes.data.data.queueInfo.waitingCount === 'number', 'Waiting count is numeric');
    assert(Array.isArray(centreDetailsRes.data.data.counters), 'Returns available counters');

    // -------------------------------------------------------------
    // TEST 5: Customer Profile Management & Password Change
    // -------------------------------------------------------------
    console.log('\n--- TEST 5: Customer Profile & Security ---');

    // 5a. Get Profile
    const profileRes = await request(`${BASE_URL}/customer/profile`, {
      method: 'GET',
      headers: authHeader,
    });
    assert(profileRes.status === 200, 'Get customer profile returns HTTP 200');
    assert(profileRes.data.data.email === 'john@customer.com', 'Profile matches authenticated user');

    // 5b. Update Profile (Name & Phone)
    const updateProfileRes = await request(`${BASE_URL}/customer/profile`, {
      method: 'PUT',
      headers: authHeader,
      body: {
        name: 'John Doe Updated',
        phoneNumber: '+91 98888 77777',
      },
    });
    assert(updateProfileRes.status === 200, 'Update profile returns HTTP 200');
    assert(updateProfileRes.data.data.name === 'John Doe Updated', 'Profile name updated');
    assert(updateProfileRes.data.data.phoneNumber === '+91 98888 77777', 'Profile phone updated');

    // 5c. Change Password - Wrong current password test
    const wrongPassRes = await request(`${BASE_URL}/customer/change-password`, {
      method: 'PUT',
      headers: authHeader,
      body: {
        currentPassword: 'WrongPassword!',
        newPassword: 'NewSecurePass@123',
      },
    });
    assert(wrongPassRes.status === 400, 'Wrong current password correctly rejected with HTTP 400');

    // 5d. Change Password - Correct password update
    const validPassRes = await request(`${BASE_URL}/customer/change-password`, {
      method: 'PUT',
      headers: authHeader,
      body: {
        currentPassword: 'Customer@123',
        newPassword: 'Customer@123Updated',
      },
    });
    assert(validPassRes.status === 200, 'Password update succeeds with HTTP 200');

    // Revert password back for test repeatability
    await request(`${BASE_URL}/customer/change-password`, {
      method: 'PUT',
      headers: authHeader,
      body: {
        currentPassword: 'Customer@123Updated',
        newPassword: 'Customer@123',
      },
    });

    // -------------------------------------------------------------
    // TEST 6: Booking History & Token Details
    // -------------------------------------------------------------
    console.log('\n--- TEST 6: Booking History & Token Details ---');

    // 6a. Get History
    const historyRes = await request(`${BASE_URL}/customer/history`, {
      method: 'GET',
      headers: authHeader,
    });
    assert(historyRes.status === 200, 'Booking history returns HTTP 200');
    assert(Array.isArray(historyRes.data.data), 'History data is an array');

    if (historyRes.data.data.length > 0) {
      const sampleToken = historyRes.data.data[0];
      assert(!!sampleToken.tokenNumber, 'Tokens contain tokenNumber');
      assert(!!sampleToken.status, 'Tokens contain status field');

      // 6b. Single Token Details
      const tokenDetailRes = await request(`${BASE_URL}/customer/token/${sampleToken._id}`, {
        method: 'GET',
        headers: authHeader,
      });
      assert(tokenDetailRes.status === 200, 'Single token details return HTTP 200');
      assert(!!tokenDetailRes.data.data.qrCodeDataUrl, 'Token contains Base64 QR code data URL');
    }

    // 6c. Filter by status
    const filterStatusRes = await request(`${BASE_URL}/customer/history?status=completed`, {
      method: 'GET',
      headers: authHeader,
    });
    assert(filterStatusRes.status === 200, 'History status filtering returns HTTP 200');

    // -------------------------------------------------------------
    // TEST 7: Security & Unauthorized Protection
    // -------------------------------------------------------------
    console.log('\n--- TEST 7: Unauthorized Access Prevention ---');
    const unauthDashRes = await request(`${BASE_URL}/customer/dashboard`, {
      method: 'GET',
    });
    assert(unauthDashRes.status === 401, 'Unauthenticated call to customer dashboard returns HTTP 401 Unauthorized');

    const unauthProfileRes = await request(`${BASE_URL}/customer/profile`, {
      method: 'GET',
    });
    assert(unauthProfileRes.status === 401, 'Unauthenticated call to customer profile returns HTTP 401 Unauthorized');

    console.log('\n================================================================');
    console.log(`🏁 TEST RESULTS: ${passedCount} PASSED, ${failedCount} FAILED`);
    console.log('================================================================\n');

    process.exit(failedCount > 0 ? 1 : 0);
  } catch (error) {
    console.error('Fatal test error:', error);
    process.exit(1);
  }
}

runCustomerTests();
