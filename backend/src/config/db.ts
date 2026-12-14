import mongoose from 'mongoose';
import { env } from './env';

let connected = false;

export async function connectDB(uri?: string): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    connected = true;
    return mongoose;
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri ?? env.mongoUri, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 20,
  });
  connected = true;
  if (!env.isTest) {
    console.log(`[db] connected to ${mongoose.connection.name}`);
  }
  return mongoose;
}

export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  connected = false;
}

export function isConnected(): boolean {
  return connected && mongoose.connection.readyState === 1;
}
