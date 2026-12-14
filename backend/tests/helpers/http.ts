import request from 'supertest';
import { createApp } from '../../src/app';
import { UserModel } from '../../src/models/User';
import type { UserRole } from '../../src/constants';

export const app = createApp();
export const TEST_PASSWORD = 'Test@12345';

let sequence = 0;

export interface TestUser {
  id: string;
  email: string;
  role: UserRole;
  cookie: string;
}

export async function createUser(
  role: UserRole,
  overrides: { name?: string; email?: string; phone?: string } = {},
): Promise<{ id: string; email: string; role: UserRole }> {
  sequence += 1;
  const email = overrides.email ?? `${role.toLowerCase()}-${Date.now()}-${sequence}@test.local`;
  const doc = await UserModel.create({
    name: overrides.name ?? `${role} Test`,
    email,
    passwordHash: TEST_PASSWORD,
    role,
    phone: overrides.phone ?? '+91 90000 00000',
    active: true,
  });
  return { id: String(doc._id), email, role };
}

export async function login(email: string, password = TEST_PASSWORD): Promise<{ response: request.Response; cookie: string }> {
  const response = await request(app).post('/api/v1/auth/login').send({ email, password });
  const raw = response.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = (raw ?? []).map((entry) => entry.split(';')[0]).join('; ');
  return { response, cookie };
}

export async function createUserWithSession(
  role: UserRole,
  overrides: { name?: string; email?: string } = {},
): Promise<TestUser> {
  const user = await createUser(role, overrides);
  const { response, cookie } = await login(user.email);
  if (response.status !== 200) {
    throw new Error(`Login failed for ${user.email}: ${JSON.stringify(response.body)}`);
  }
  return { ...user, cookie };
}

export interface InstallationPayload {
  name?: string;
  type?: 'COLD_STORAGE' | 'WATER_PUMP';
  farmer?: string;
  owner?: string;
  coldStorage?: Record<string, unknown>;
  waterPump?: Record<string, unknown>;
  location?: Record<string, unknown>;
}

export async function createInstallation(
  cookie: string,
  payload: InstallationPayload = {},
): Promise<Record<string, any>> {
  sequence += 1;
  const type = payload.type ?? 'COLD_STORAGE';
  const body = {
    name: payload.name ?? `${type === 'COLD_STORAGE' ? 'Test Cold Store' : 'Test Solar Pump'} ${sequence}`,
    type,
    farmer: payload.farmer,
    owner: payload.owner,
    location: payload.location ?? { village: 'Test Village', district: 'Pune', state: 'Maharashtra', latitude: 18.5, longitude: 73.8 },
    manufacturer: 'Test Manufacturing',
    capacityKwp: 5,
    coldStorage:
      type === 'COLD_STORAGE' ? payload.coldStorage ?? { capacityTonnes: 10, product: 'Onion', minTemperature: 2, maxTemperature: 8, minHumidity: 55, maxHumidity: 85 } : undefined,
    waterPump:
      type === 'WATER_PUMP' ? payload.waterPump ?? { pumpModel: 'Test Pump', ratedFlowLpm: 50, headMeters: 40, motorRatedKw: 3.7, serviceIntervalHours: 500 } : undefined,
  };
  const response = await request(app).post('/api/v1/installations').set('Cookie', cookie).send(body);
  if (response.status !== 201) {
    throw new Error(`Installation creation failed: ${JSON.stringify(response.body)}`);
  }
  return response.body.data;
}
