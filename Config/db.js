import mongoose from 'mongoose';

let connectionPromise;

const connectDB = async () => {
  const DB_URI = process.env.DATABASE;

  if (!DB_URI) {
    throw new Error('DATABASE environment variable is not configured');
  }

  if (mongoose.connection.readyState === 1) return mongoose.connection;

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(DB_URI, {
      serverSelectionTimeoutMS: 15000,
      socketTimeoutMS: 45000,
      heartbeatFrequencyMS: 10000,
    }).then(async () => {
      console.log('connected');

      // Drop the old unique index on email if it exists to allow compound unique index.
      try {
        await mongoose.connection.db.collection('users').dropIndex('email_1');
        console.log('Successfully dropped old unique index email_1');
      } catch {
        // The index may already be absent.
      }

      return mongoose.connection;
    }).catch((err) => {
      connectionPromise = undefined;
      throw err;
    });
  }

  return connectionPromise;
};

export default connectDB;
