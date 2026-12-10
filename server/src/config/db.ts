import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../lib/logger.js';

let isMongoConnected = false;

export async function connectDatabase(): Promise<boolean> {
  if (env.NODE_ENV === 'test') {
    return false;
  }

  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 2500,
    });
    isMongoConnected = true;
    logger.info({ uri: env.MONGODB_URI.replace(/\/\/.*@/, '//***@') }, 'Connected to MongoDB');
    return true;
  } catch (err) {
    isMongoConnected = false;
    // RISK: Falling back to in-memory datastore when MongoDB is unreachable in local dev; production deploys must enforce live MongoDB connectivity.
    logger.warn(
      { err: err instanceof Error ? err.message : String(err) },
      'MongoDB unavailable — running with seeded in-memory fallback store',
    );
    return false;
  }
}

export function getDatabaseStatus(): 'connected' | 'memory-fallback' {
  return isMongoConnected && mongoose.connection.readyState === 1
    ? 'connected'
    : 'memory-fallback';
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  isMongoConnected = false;
}
