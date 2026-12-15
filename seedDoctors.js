import mongoose from 'mongoose';
import dotenv from 'dotenv';
import dns from 'dns';
import bcrypt from 'bcryptjs';
import User from './Models/userModel.js';

dotenv.config();
dns.setServers(['8.8.8.8', '1.1.1.1']);

const DB_URI = process.env.DATABASE;

if (!DB_URI) {
  console.error('Error: DATABASE environment variable is not defined in .env');
  process.exit(1);
}

const doctorsData = [
  {
    name: 'Dr. Ali Raza',
    email: 'ali.raza@example.com',
    phone: '0300-1111111',
    password: 'doctor123',
    role: 'doctor',
    avatar: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&q=80&w=200',
    speciality: 'Cardiologist',
    hospital: 'Shaukat Khanum Memorial Hospital, Lahore',
    description: 'Senior Cardiologist with 15+ years of experience in interventional cardiology. Specializes in angioplasty and heart failure management.',
    isVerified: true,
    verificationStatus: 'verified',
    schedule: {
      isAvailable: true,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      slots: [
        { start: '09:00 AM', end: '12:00 PM', active: true },
        { start: '02:00 PM', end: '05:00 PM', active: true },
        { start: '07:00 PM', end: '09:00 PM', active: false },
        { start: '', end: '', active: false },
        { start: '', end: '', active: false },
      ],
      slotPrices: { 10: 500, 15: 800, 20: 1000, 30: 1500, 45: 2000, 60: 2500 },
      activeSlots: [],
    },
  },
  {
    name: 'Dr. Fatima Zafar',
    email: 'fatima.zafar@example.com',
    phone: '0300-2222222',
    password: 'doctor123',
    role: 'doctor',
    avatar: 'https://images.unsplash.com/photo-1594824813573-246434de83fb?auto=format&fit=crop&q=80&w=200',
    speciality: 'Gynecologist',
    hospital: 'Aga Khan University Hospital, Karachi',
    description: 'Consultant Gynecologist & Obstetrician. Expertise in high-risk pregnancies, laparoscopic surgery, and women\'s health.',
    isVerified: true,
    verificationStatus: 'verified',
    schedule: {
      isAvailable: true,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Sat'],
      slots: [
        { start: '10:00 AM', end: '01:00 PM', active: true },
        { start: '03:00 PM', end: '06:00 PM', active: true },
        { start: '08:00 PM', end: '10:00 PM', active: false },
        { start: '', end: '', active: false },
        { start: '', end: '', active: false },
      ],
      slotPrices: { 10: 500, 15: 700, 20: 1000, 30: 1200, 45: 1800, 60: 2200 },
      activeSlots: [],
    },
  },
  {
    name: 'Dr. Ahmed Khan',
    email: 'ahmed.khan@example.com',
    phone: '0300-3333333',
    password: 'doctor123',
    role: 'doctor',
    avatar: 'https://images.unsplash.com/photo-1622253692010-333f2da2031d?auto=format&fit=crop&q=80&w=200',
    speciality: 'Dentist',
    hospital: 'Liaquat National Hospital, Karachi',
    description: 'Expert Dental Surgeon specializing in root canals, dental implants, and cosmetic dentistry. Over 12 years of experience.',
    isVerified: true,
    verificationStatus: 'verified',
    schedule: {
      isAvailable: true,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      slots: [
        { start: '09:00 AM', end: '11:00 AM', active: true },
        { start: '02:00 PM', end: '05:00 PM', active: true },
        { start: '06:00 PM', end: '08:00 PM', active: false },
        { start: '', end: '', active: false },
        { start: '', end: '', active: false },
      ],
      slotPrices: { 10: 300, 15: 500, 20: 700, 30: 1000, 45: 1500, 60: 2000 },
      activeSlots: [],
    },
  },
  {
    name: 'Dr. Saima Bibi',
    email: 'saima.bibi@example.com',
    phone: '0300-4444444',
    password: 'doctor123',
    role: 'doctor',
    avatar: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&q=80&w=200',
    speciality: 'Neurologist',
    hospital: 'Mayo Hospital, Lahore',
    description: 'Leading Neurologist specializing in stroke management, epilepsy, migraine disorders, and neurodegenerative diseases.',
    isVerified: true,
    verificationStatus: 'verified',
    schedule: {
      isAvailable: true,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      slots: [
        { start: '08:00 AM', end: '11:00 AM', active: true },
        { start: '01:00 PM', end: '03:00 PM', active: true },
        { start: '05:00 PM', end: '07:00 PM', active: false },
        { start: '', end: '', active: false },
        { start: '', end: '', active: false },
      ],
      slotPrices: { 10: 600, 15: 900, 20: 1200, 30: 1800, 45: 2500, 60: 3000 },
      activeSlots: [],
    },
  },
  {
    name: 'Dr. Usman Malik',
    email: 'usman.malik@example.com',
    phone: '0300-5555555',
    password: 'doctor123',
    role: 'doctor',
    avatar: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&q=80&w=200',
    speciality: 'Cardiologist',
    hospital: 'PIMS Hospital, Islamabad',
    description: 'Cardiologist with expertise in echocardiography, cardiac catheterization, and preventive cardiology. Published multiple research papers.',
    isVerified: true,
    verificationStatus: 'verified',
    schedule: {
      isAvailable: true,
      workingDays: ['Mon', 'Tue', 'Wed', 'Fri', 'Sat'],
      slots: [
        { start: '10:00 AM', end: '01:00 PM', active: true },
        { start: '03:00 PM', end: '06:00 PM', active: true },
        { start: '08:00 PM', end: '10:00 PM', active: false },
        { start: '', end: '', active: false },
        { start: '', end: '', active: false },
      ],
      slotPrices: { 10: 400, 15: 600, 20: 800, 30: 1200, 45: 1800, 60: 2200 },
      activeSlots: [],
    },
  },
  {
    name: 'Dr. Hira Shah',
    email: 'hira.shah@example.com',
    phone: '0300-6666666',
    password: 'doctor123',
    role: 'doctor',
    avatar: 'https://images.unsplash.com/photo-1582750433449-648ed127bb54?auto=format&fit=crop&q=80&w=200',
    speciality: 'Gynecologist',
    hospital: 'Lady Reading Hospital, Peshawar',
    description: 'Experienced Gynecologist specializing in infertility treatment, IVF, and minimally invasive gynecological surgery.',
    isVerified: true,
    verificationStatus: 'verified',
    schedule: {
      isAvailable: true,
      workingDays: ['Mon', 'Tue', 'Thu', 'Fri', 'Sat'],
      slots: [
        { start: '09:00 AM', end: '12:00 PM', active: true },
        { start: '02:00 PM', end: '05:00 PM', active: true },
        { start: '06:00 PM', end: '08:00 PM', active: false },
        { start: '', end: '', active: false },
        { start: '', end: '', active: false },
      ],
      slotPrices: { 10: 400, 15: 600, 20: 800, 30: 1000, 45: 1500, 60: 2000 },
      activeSlots: [],
    },
  },
  {
    name: 'Dr. Bilal Ahmed',
    email: 'bilal.ahmed@example.com',
    phone: '0300-7777777',
    password: 'doctor123',
    role: 'doctor',
    avatar: 'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?auto=format&fit=crop&q=80&w=200',
    speciality: 'Dentist',
    hospital: 'Jinnah Hospital, Lahore',
    description: 'Cosmetic Dentist and Orthodontist. Expert in braces, teeth whitening, veneers, and pediatric dentistry.',
    isVerified: true,
    verificationStatus: 'verified',
    schedule: {
      isAvailable: true,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      slots: [
        { start: '11:00 AM', end: '02:00 PM', active: true },
        { start: '04:00 PM', end: '07:00 PM', active: true },
        { start: '08:00 PM', end: '10:00 PM', active: false },
        { start: '', end: '', active: false },
        { start: '', end: '', active: false },
      ],
      slotPrices: { 10: 250, 15: 400, 20: 600, 30: 800, 45: 1200, 60: 1500 },
      activeSlots: [],
    },
  },
  {
    name: 'Dr. Zainab Ali',
    email: 'zainab.ali@example.com',
    phone: '0300-8888888',
    password: 'doctor123',
    role: 'doctor',
    avatar: 'https://images.unsplash.com/photo-1612531386530-97286d97c2b1?auto=format&fit=crop&q=80&w=200',
    speciality: 'Neurologist',
    hospital: 'Dow University Hospital, Karachi',
    description: 'Neurologist specializing in pediatric neurology, autism spectrum disorders, ADHD, and developmental delays.',
    isVerified: true,
    verificationStatus: 'verified',
    schedule: {
      isAvailable: true,
      workingDays: ['Mon', 'Wed', 'Thu', 'Fri'],
      slots: [
        { start: '08:00 AM', end: '11:00 AM', active: true },
        { start: '01:00 PM', end: '04:00 PM', active: true },
        { start: '06:00 PM', end: '08:00 PM', active: false },
        { start: '', end: '', active: false },
        { start: '', end: '', active: false },
      ],
      slotPrices: { 10: 500, 15: 800, 20: 1000, 30: 1500, 45: 2000, 60: 2500 },
      activeSlots: [],
    },
  },
  {
    name: 'Dr. Tariq Mehmood',
    email: 'tariq.mehmood@example.com',
    phone: '0300-9999999',
    password: 'doctor123',
    role: 'doctor',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200',
    speciality: 'Cardiologist',
    hospital: 'Combined Military Hospital, Rawalpindi',
    description: 'Cardiothoracic surgeon with 20+ years of experience. Specializes in bypass surgery, valve replacement, and heart transplants.',
    isVerified: true,
    verificationStatus: 'verified',
    schedule: {
      isAvailable: true,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      slots: [
        { start: '07:00 AM', end: '10:00 AM', active: true },
        { start: '12:00 PM', end: '03:00 PM', active: true },
        { start: '05:00 PM', end: '07:00 PM', active: false },
        { start: '', end: '', active: false },
        { start: '', end: '', active: false },
      ],
      slotPrices: { 10: 800, 15: 1200, 20: 1500, 30: 2000, 45: 3000, 60: 4000 },
      activeSlots: [],
    },
  },
  {
    name: 'Dr. Mariam Iqbal',
    email: 'mariam.iqbal@example.com',
    phone: '0300-1010101',
    password: 'doctor123',
    role: 'doctor',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=200',
    speciality: 'Gynecologist',
    hospital: 'Civil Hospital, Karachi',
    description: 'Senior Gynecologist with expertise in menopause management, adolescent gynecology, and family planning services.',
    isVerified: true,
    verificationStatus: 'verified',
    schedule: {
      isAvailable: true,
      workingDays: ['Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      slots: [
        { start: '10:00 AM', end: '01:00 PM', active: true },
        { start: '03:00 PM', end: '06:00 PM', active: true },
        { start: '07:00 PM', end: '09:00 PM', active: false },
        { start: '', end: '', active: false },
        { start: '', end: '', active: false },
      ],
      slotPrices: { 10: 350, 15: 550, 20: 700, 30: 1000, 45: 1400, 60: 1800 },
      activeSlots: [],
    },
  },
  {
    name: 'Dr. Kamran Haider',
    email: 'kamran.haider@example.com',
    phone: '0300-1212121',
    password: 'doctor123',
    role: 'doctor',
    avatar: 'https://images.unsplash.com/photo-1551601678-08ae5c03d2ff?auto=format&fit=crop&q=80&w=200',
    speciality: 'Dentist',
    hospital: 'Akhtar Saeed Dental College, Lahore',
    description: 'Oral and Maxillofacial Surgeon. Expert in wisdom tooth extraction, jaw surgery, dental implants, and oral pathology.',
    isVerified: true,
    verificationStatus: 'verified',
    schedule: {
      isAvailable: true,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      slots: [
        { start: '09:00 AM', end: '12:00 PM', active: true },
        { start: '02:00 PM', end: '05:00 PM', active: true },
        { start: '06:00 PM', end: '08:00 PM', active: true },
        { start: '', end: '', active: false },
        { start: '', end: '', active: false },
      ],
      slotPrices: { 10: 300, 15: 500, 20: 700, 30: 1000, 45: 1500, 60: 2000 },
      activeSlots: [],
    },
  },
  {
    name: 'Dr. Ayesha Siddiqua',
    email: 'ayesha.siddiqua@example.com',
    phone: '0300-1313131',
    password: 'doctor123',
    role: 'doctor',
    avatar: 'https://images.unsplash.com/photo-1591604021695-0c2c1e5f6d3b?auto=format&fit=crop&q=80&w=200',
    speciality: 'Neurologist',
    hospital: 'Services Hospital, Lahore',
    description: 'Neurophysiologist specializing in EEG, EMG, sleep disorders, multiple sclerosis, and neuromuscular diseases.',
    isVerified: true,
    verificationStatus: 'verified',
    schedule: {
      isAvailable: true,
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      slots: [
        { start: '08:00 AM', end: '11:00 AM', active: true },
        { start: '01:00 PM', end: '04:00 PM', active: true },
        { start: '', end: '', active: false },
        { start: '', end: '', active: false },
        { start: '', end: '', active: false },
      ],
      slotPrices: { 10: 450, 15: 700, 20: 900, 30: 1300, 45: 1800, 60: 2200 },
      activeSlots: [],
    },
  },
];

const seedDoctors = async () => {
  try {
    await mongoose.connect(DB_URI, {
      serverSelectionTimeoutMS: 15000,
      socketTimeoutMS: 45000,
    });
    console.log('✅ Connected to MongoDB');

    let created = 0;
    let skipped = 0;

    for (const docData of doctorsData) {
      const existing = await User.findOne({ email: docData.email, role: 'doctor' });
      if (existing) {
        console.log(`⏭️  Skipped: ${docData.name} (already exists)`);
        skipped++;
        continue;
      }

      const doctor = new User(docData);
      await doctor.save();
      console.log(`✅ Created: ${docData.name} - ${docData.speciality} - ${docData.hospital}`);
      created++;
    }

    console.log('\n═══════════════════════════════════');
    console.log(`📊 Summary: ${created} created, ${skipped} skipped`);
    console.log('═══════════════════════════════════\n');

    // List all doctors
    const allDoctors = await User.find({ role: 'doctor' }).select('name speciality hospital verificationStatus');
    console.log('📋 All Doctors in Database:');
    allDoctors.forEach((d, i) => {
      console.log(`   ${i + 1}. ${d.name} | ${d.speciality} | ${d.hospital} | ${d.verificationStatus}`);
    });

    await mongoose.disconnect();
    console.log('\n✅ Disconnected from MongoDB');
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

seedDoctors();
