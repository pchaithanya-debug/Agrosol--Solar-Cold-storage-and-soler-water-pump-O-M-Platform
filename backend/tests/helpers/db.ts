import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../../src/config/db';
import { invalidateRuleCache } from '../../src/services/faultEngine';

export async function setupTestDb(): Promise<void> {
  await connectDB();
  await mongoose.connection.dropDatabase();
  invalidateRuleCache();
}

export async function teardownTestDb(): Promise<void> {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
}
