import mongoose from 'mongoose';
import dns from 'dns';

// Configure custom DNS servers to prevent ESERVFAIL error due to local DNS timeouts
dns.setServers(['8.8.8.8', '1.1.1.1']);

const connectDB = async () => {
  const DB_URI = process.env.DATABASE;
  
  if (!DB_URI) {
    console.error("Error: DATABASE environment variable is not defined in .env");
    process.exit(1);
  }

  try {
    await mongoose.connect(DB_URI, {
      serverSelectionTimeoutMS: 15000,
      socketTimeoutMS: 45000,
      heartbeatFrequencyMS: 10000,
    });
    console.log("connected");

    // Drop the old unique index on email if it exists to allow compound unique index
    try {
      await mongoose.connection.db.collection('users').dropIndex('email_1');
      console.log("Successfully dropped old unique index email_1");
    } catch (indexErr) {
      // The index might already be dropped or not exist, which is fine
    }
  } catch (err) {
    console.error("Database connection failed:", err.message);
    process.exit(1);
  }
};

export default connectDB;
