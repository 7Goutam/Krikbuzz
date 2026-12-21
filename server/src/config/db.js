import mongoose from 'mongoose';
import { env } from './env.js';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersRegistered = false;

const isPlaceholderMongoUri = (uri) =>
  !uri ||
  uri.includes('<username>') ||
  uri.includes('<password>') ||
  uri.includes('<cluster>');

const registerConnectionListeners = () => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    console.log(
      `✅ MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`
    );
  });

  mongoose.connection.on('error', (err) => {
    console.error(`❌ MongoDB connection error: ${err.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('⚠️  MongoDB disconnected');
  });
};

export const getDbStatus = () => {
  const readyState = mongoose.connection.readyState;
  return {
    state: READY_STATE_LABELS[readyState] ?? 'unknown',
    connected: readyState === 1,
    name: readyState === 1 ? mongoose.connection.name : null,
  };
};

export const connectDB = async () => {
  registerConnectionListeners();

  if (isPlaceholderMongoUri(env.mongoUri)) {
    const message =
      'MONGO_URI is missing or still uses placeholder values. Update server/.env with your MongoDB Atlas (or local MongoDB) connection string.';
    if (env.isProduction) {
      throw new Error(message);
    }
    console.warn(`⚠️  ${message}`);
    return false;
  }

  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    return true;
  } catch (err) {
    if (env.isProduction) {
      throw err;
    }
    console.error(`❌ Could not connect to MongoDB: ${err.message}`);
    console.warn(
      '⚠️  Continuing in development mode so you can inspect /api/health. Fix MONGO_URI in server/.env and restart.'
    );
    return false;
  }
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};
