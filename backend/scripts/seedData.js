require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const {
  User,
  ServiceProvider,
  ServiceCentre,
  Service,
  Counter,
  Token,
  TokenSequence,
  Feedback,
} = require('../models');
const {
  getTodayDateString,
  generateTokenQRCode,
} = require('../services/queueService');

const seedComprehensiveData = async () => {
  try {
    const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/queueless_db';
    await mongoose.connect(mongoUri);
    console.log('✅ Connected to MongoDB for seeding initial platform data...');

    // Clear old sample data safely
    await Promise.all([
      User.deleteMany({ email: { $in: [
        'admin@queueless.com',
        'apollo@provider.com',
        'sbc@provider.com',
        'citycivic@provider.com',
        'john@customer.com',
        'priya@customer.com'
      ] } }),
      ServiceProvider.deleteMany({ organizationName: { $in: [
        'Apollo Super-Speciality Hospital',
        'State Bank of Commerce',
        'City Civic Registry & Passports'
      ] } }),
    ]);

    console.log('🧹 Cleaned existing seed test accounts...');

    // 1. Create Admin User
    const adminUser = await User.create({
      name: 'QueueLess Master Admin',
      email: 'admin@queueless.com',
      password: 'Admin@123456',
      role: 'admin',
      isEmailVerified: true,
      status: 'active',
    });

    // 2. Create Customers
    const customerJohn = await User.create({
      name: 'John Doe',
      email: 'john@customer.com',
      password: 'Customer@123',
      role: 'customer',
      phoneNumber: '+91 98765 43210',
      isEmailVerified: true,
      status: 'active',
    });

    const customerPriya = await User.create({
      name: 'Priya Sharma',
      email: 'priya@customer.com',
      password: 'Customer@123',
      role: 'customer',
      phoneNumber: '+91 91234 56789',
      isEmailVerified: true,
      status: 'active',
    });

    // 3. Create Approved Provider 1: Apollo Hospital
    const apolloUser = await User.create({
      name: 'Dr. Ramesh Kumar (Director)',
      email: 'apollo@provider.com',
      password: 'Provider@123',
      role: 'service_provider',
      phoneNumber: '+91 80 2222 3333',
      isEmailVerified: true,
      status: 'active',
    });

    const apolloProvider = await ServiceProvider.create({
      user: apolloUser._id,
      organizationName: 'Apollo Super-Speciality Hospital',
      category: 'hospital',
      registrationNumber: 'HOSP-BLR-2024-889',
      taxOrLicenseNumber: 'GSTIN29AAACA1234F1Z5',
      description: 'Leading multi-speciality tertiary care medical centre.',
      contactEmail: 'contact@apollo-hospital.org',
      contactPhone: '+91 80 2630 4050',
      website: 'https://apollohospitals.com',
      approvalStatus: 'approved',
      approvedAt: new Date(),
      approvedBy: adminUser._id,
    });

    // Apollo Service Centre (Main Branch)
    const apolloCentre = await ServiceCentre.create({
      serviceProvider: apolloProvider._id,
      name: 'Apollo Hospital - Bannerghatta Road',
      branchCode: 'APOLLO-BG',
      category: 'hospital',
      address: {
        street: '154/11, Opposite IIM-B, Bannerghatta Main Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560076',
        country: 'India',
      },
      location: {
        type: 'Point',
        coordinates: [77.5993, 12.8948], // Bannerghatta Road, Bengaluru
      },
      contactPhone: '+91 80 2630 4050',
      contactEmail: 'apollo.bg@apollo-hospital.org',
      operatingHours: {
        monday: { open: '08:00', close: '20:00', isClosed: false },
        tuesday: { open: '08:00', close: '20:00', isClosed: false },
        wednesday: { open: '08:00', close: '20:00', isClosed: false },
        thursday: { open: '08:00', close: '20:00', isClosed: false },
        friday: { open: '08:00', close: '20:00', isClosed: false },
        saturday: { open: '08:00', close: '18:00', isClosed: false },
        sunday: { open: '09:00', close: '14:00', isClosed: false },
      },
      isActive: true,
      averageRating: 4.8,
      totalReviews: 124,
    });

    // Apollo Services
    const serviceCardio = await Service.create({
      serviceCentre: apolloCentre._id,
      serviceProvider: apolloProvider._id,
      name: 'Cardiology Consultation',
      code: 'CARD',
      description: 'Outpatient consultation with Senior Cardiologist',
      category: 'Cardiology',
      estimatedDurationMinutes: 15,
      maxDailyTokens: 80,
      isActive: true,
    });

    const serviceGeneralOPD = await Service.create({
      serviceCentre: apolloCentre._id,
      serviceProvider: apolloProvider._id,
      name: 'General OPD & Health Check',
      code: 'GOPD',
      description: 'General physician physical consultation & triage',
      category: 'General Medicine',
      estimatedDurationMinutes: 10,
      maxDailyTokens: 150,
      isActive: true,
    });

    // Apollo Counters
    const counter1 = await Counter.create({
      serviceCentre: apolloCentre._id,
      counterNumber: 1,
      counterName: 'OPD Counter 1',
      assignedServices: [serviceGeneralOPD._id],
      staffName: 'Nurse Anita',
      status: 'active',
    });

    const counter2 = await Counter.create({
      serviceCentre: apolloCentre._id,
      counterNumber: 2,
      counterName: 'Cardio Chamber 2',
      assignedServices: [serviceCardio._id],
      staffName: 'Dr. Vivek Menon',
      status: 'active',
    });

    // 4. Create Approved Provider 2: State Bank of Commerce
    const sbcUser = await User.create({
      name: 'Vikram Mehta (Branch Manager)',
      email: 'sbc@provider.com',
      password: 'Provider@123',
      role: 'service_provider',
      phoneNumber: '+91 80 4455 6677',
      isEmailVerified: true,
      status: 'active',
    });

    const sbcProvider = await ServiceProvider.create({
      user: sbcUser._id,
      organizationName: 'State Bank of Commerce',
      category: 'bank',
      registrationNumber: 'BNK-RBI-IND-4001',
      taxOrLicenseNumber: 'GSTIN29BANK12345Z1',
      description: 'Premier national commercial banking institution.',
      contactEmail: 'support@sbc-bank.com',
      contactPhone: '+91 80 4455 6677',
      website: 'https://sbc-bank.com',
      approvalStatus: 'approved',
      approvedAt: new Date(),
      approvedBy: adminUser._id,
    });

    const sbcCentre = await ServiceCentre.create({
      serviceProvider: sbcProvider._id,
      name: 'State Bank of Commerce - MG Road Branch',
      branchCode: 'SBC-MGR',
      category: 'bank',
      address: {
        street: '45, Mahatma Gandhi Road, Central Commercial District',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        country: 'India',
      },
      location: {
        type: 'Point',
        coordinates: [77.6081, 12.9754], // MG Road, Bengaluru
      },
      contactPhone: '+91 80 4455 6677',
      contactEmail: 'mgroad@sbc-bank.com',
      operatingHours: {
        monday: { open: '10:00', close: '16:00', isClosed: false },
        tuesday: { open: '10:00', close: '16:00', isClosed: false },
        wednesday: { open: '10:00', close: '16:00', isClosed: false },
        thursday: { open: '10:00', close: '16:00', isClosed: false },
        friday: { open: '10:00', close: '16:00', isClosed: false },
        saturday: { open: '10:00', close: '14:00', isClosed: false },
        sunday: { open: '10:00', close: '14:00', isClosed: true },
      },
      isActive: true,
      averageRating: 4.5,
      totalReviews: 68,
    });

    const serviceCash = await Service.create({
      serviceCentre: sbcCentre._id,
      serviceProvider: sbcProvider._id,
      name: 'Cash Deposit & Withdrawal',
      code: 'CASH',
      description: 'High value teller transactions and currency exchange',
      category: 'Cashier',
      estimatedDurationMinutes: 8,
      maxDailyTokens: 200,
      isActive: true,
    });

    const serviceAcct = await Service.create({
      serviceCentre: sbcCentre._id,
      serviceProvider: sbcProvider._id,
      name: 'New Account Opening & KYC',
      code: 'KYC',
      description: 'Savings, Current, NRI account documentation and biometric KYC',
      category: 'Customer Desk',
      estimatedDurationMinutes: 20,
      maxDailyTokens: 50,
      isActive: true,
    });

    const bankCounter1 = await Counter.create({
      serviceCentre: sbcCentre._id,
      counterNumber: 1,
      counterName: 'Cash Counter 1',
      assignedServices: [serviceCash._id],
      staffName: 'Sanjay Rawat',
      status: 'active',
    });

    const bankCounter2 = await Counter.create({
      serviceCentre: sbcCentre._id,
      counterNumber: 2,
      counterName: 'Accounts & KYC Desk',
      assignedServices: [serviceAcct._id],
      staffName: 'Meenakshi Iyer',
      status: 'active',
    });

    // 5. Create Pending Provider (City Civic Registry) for Admin to review & approve
    const civicUser = await User.create({
      name: 'Suresh Patil (Registrar)',
      email: 'citycivic@provider.com',
      password: 'Provider@123',
      role: 'service_provider',
      phoneNumber: '+91 80 2233 4455',
      isEmailVerified: true,
      status: 'active',
    });

    await ServiceProvider.create({
      user: civicUser._id,
      organizationName: 'City Civic Registry & Passports',
      category: 'government',
      registrationNumber: 'GOV-CIVIC-2025-01',
      taxOrLicenseNumber: 'GOVT-TAX-BLR-099',
      description: 'Municipal registration, birth certificates, and passport verification.',
      contactEmail: 'helpdesk@citycivic.gov.in',
      contactPhone: '+91 80 2233 4455',
      website: 'https://citycivic.gov.in',
      approvalStatus: 'pending', // Pending Admin Approval
    });

    // 6. Generate a few realistic tokens for John & Priya
    const today = getTodayDateString();

    const qr1 = await generateTokenQRCode({
      tokenNumber: 'APOLLO-BG-CARD-001',
      serviceCentre: apolloCentre.name,
      service: serviceCardio.name,
      userName: customerJohn.name,
      date: today,
    });

    const tokenJohn = await Token.create({
      tokenNumber: 'APOLLO-BG-CARD-001',
      tokenSequence: 1,
      serviceCentre: apolloCentre._id,
      service: serviceCardio._id,
      user: customerJohn._id,
      counter: counter2._id,
      status: 'calling',
      dateString: today,
      queuePosition: 1,
      estimatedWaitMinutes: 0,
      calledTime: new Date(),
      qrCodeDataUrl: qr1,
    });

    counter2.currentServingToken = tokenJohn._id;
    await counter2.save();

    const qr2 = await generateTokenQRCode({
      tokenNumber: 'APOLLO-BG-CARD-002',
      serviceCentre: apolloCentre.name,
      service: serviceCardio.name,
      userName: customerPriya.name,
      date: today,
    });

    await Token.create({
      tokenNumber: 'APOLLO-BG-CARD-002',
      tokenSequence: 2,
      serviceCentre: apolloCentre._id,
      service: serviceCardio._id,
      user: customerPriya._id,
      status: 'waiting',
      dateString: today,
      queuePosition: 1, // Next in line
      estimatedWaitMinutes: 15,
      qrCodeDataUrl: qr2,
    });

    console.log('------------------------------------------------------------');
    console.log('🎉 SEEDING COMPLETED SUCCESSFULLY!');
    console.log('------------------------------------------------------------');
    console.log('👑 Admin Account:');
    console.log('   Email   : admin@queueless.com');
    console.log('   Password: Admin@123456');
    console.log('\n🏥 Approved Provider 1 (Apollo Hospital):');
    console.log('   Email   : apollo@provider.com');
    console.log('   Password: Provider@123');
    console.log('\n🏦 Approved Provider 2 (State Bank of Commerce):');
    console.log('   Email   : sbc@provider.com');
    console.log('   Password: Provider@123');
    console.log('\n🏛️ Pending Provider (City Civic Registry):');
    console.log('   Email   : citycivic@provider.com');
    console.log('   Password: Provider@123 (Status: PENDING admin approval)');
    console.log('\n👤 Customer Accounts:');
    console.log('   Email   : john@customer.com  / Password: Customer@123');
    console.log('   Email   : priya@customer.com / Password: Customer@123');
    console.log('------------------------------------------------------------');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error during data seeding:', error);
    process.exit(1);
  }
};

seedComprehensiveData();
