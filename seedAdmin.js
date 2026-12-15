import mongoose from 'mongoose';
import dotenv from 'dotenv';
import dns from 'dns';
import User from './Models/userModel.js';

dotenv.config();

// Configure custom DNS servers to prevent ESERVFAIL error
dns.setServers(['8.8.8.8', '1.1.1.1']);

const DB_URI = process.env.DATABASE;

if (!DB_URI) {
  console.error('Error: DATABASE environment variable is not defined in .env');
  process.exit(1);
}

const seedAdmin = async () => {
  try {
    await mongoose.connect(DB_URI);
    console.log('Connected to MongoDB');

    const adminEmail = 'sunairahmed9908@gmail.com';
    const adminPassword = 'sunair123';
    const adminName = 'Sunair Ahmed';
    const adminPhone = '03001234567';

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: adminEmail, role: 'admin' });

    if (existingAdmin) {
      // Update existing admin to verified (2FA handles login security)
      existingAdmin.isVerified = true;
      existingAdmin.verificationCode = null;
      existingAdmin.verificationCodeExpires = null;
      await existingAdmin.save();

      console.log('✅ Admin user is verified! 2FA will be required on each login.');
      console.log('📧 Email:', adminEmail);
      console.log('🔑 Password:', adminPassword);
      console.log('👤 Role: admin');
      console.log('🆔 ID:', existingAdmin._id);
      await mongoose.disconnect();
      return;
    }

    // Create admin user (verified, 2FA on each login)
    const admin = new User({
      name: adminName,
      email: adminEmail,
      phone: adminPhone,
      password: adminPassword,
      role: 'admin',
      isVerified: true,
      verificationCode: null,
      verificationCodeExpires: null,
    });

    await admin.save();

    console.log('✅ Admin user created successfully!');
    console.log('📧 Email:', adminEmail);
    console.log('🔑 Password:', adminPassword);
    console.log('� Role: admin (2FA enabled)');
    console.log('🆔 ID:', admin._id);

    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  } catch (err) {
    console.error('Error seeding admin:', err.message);
    process.exit(1);
  }
};

seedAdmin();
