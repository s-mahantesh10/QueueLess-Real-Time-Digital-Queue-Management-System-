require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const { User } = require('../models');

const seedAdmin = async () => {
  try {
    const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/queueless_db';
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB for admin seeding...');

    const adminEmail = process.env.ADMIN_EMAIL || 'admin@queueless.com';
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123456';
    const adminName = process.env.ADMIN_NAME || 'QueueLess Master Admin';

    let existingAdmin = await User.findOne({ email: adminEmail.toLowerCase() });

    if (existingAdmin) {
      existingAdmin.role = 'admin';
      existingAdmin.status = 'active';
      existingAdmin.isEmailVerified = true;
      existingAdmin.password = adminPassword; // Will be hashed by pre-save hook
      await existingAdmin.save();
      console.log(`✅ Admin account updated successfully: ${adminEmail}`);
    } else {
      await User.create({
        name: adminName,
        email: adminEmail.toLowerCase(),
        password: adminPassword,
        role: 'admin',
        isEmailVerified: true,
        status: 'active',
      });
      console.log(`✅ Default Master Admin created successfully: ${adminEmail}`);
    }

    console.log(`-----------------------------------------------`);
    console.log(`Admin Email: ${adminEmail}`);
    console.log(`Admin Role : admin`);
    console.log(`Status     : active (Email Verified: true)`);
    console.log(`-----------------------------------------------`);

    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding admin:', error);
    process.exit(1);
  }
};

seedAdmin();
