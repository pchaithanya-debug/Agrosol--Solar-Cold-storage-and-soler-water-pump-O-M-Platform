import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, createUserWithSession, login, TEST_PASSWORD } from './helpers/http';
import { setupTestDb, teardownTestDb } from './helpers/db';

beforeAll(async () => {
  await setupTestDb();
});

afterAll(async () => {
  await teardownTestDb();
});

describe('authentication', () => {
  it('registers a farmer, sets HttpOnly cookies and returns the session profile', async () => {
    const response = await request(app).post('/api/v1/auth/register').send({
      name: 'New Farmer',
      email: 'new.farmer@test.local',
      password: TEST_PASSWORD,
      phone: '+91 90000 11111',
      address: { village: 'Wagholi', district: 'Pune', state: 'Maharashtra' },
    });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.user).toMatchObject({ email: 'new.farmer@test.local', role: 'FARMER' });
    expect(response.body.data.user).not.toHaveProperty('passwordHash');

    const cookies = response.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((cookie) => cookie.startsWith('sunphora_access='))).toBe(true);
    expect(cookies.some((cookie) => cookie.includes('HttpOnly'))).toBe(true);

    const cookie = cookies.map((entry) => entry.split(';')[0]).join('; ');
    const me = await request(app).get('/api/v1/auth/me').set('Cookie', cookie);
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe('new.farmer@test.local');
  });

  it('rejects duplicate registration with a conflict', async () => {
    const response = await request(app).post('/api/v1/auth/register').send({
      name: 'Duplicate Farmer',
      email: 'new.farmer@test.local',
      password: TEST_PASSWORD,
    });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
  });

  it('rejects invalid credentials without revealing which field failed', async () => {
    const response = await request(app).post('/api/v1/auth/login').send({
      email: 'new.farmer@test.local',
      password: 'WrongPassword1',
    });
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(response.body.error.message).toBe('Invalid email or password');
  });

  it('refreshes an authenticated session from the refresh cookie', async () => {
    const { response, cookie } = await login('new.farmer@test.local');
    expect(response.status).toBe(200);
    expect(cookie).toContain('sunphora_refresh=');

    const refreshed = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie);
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.user.email).toBe('new.farmer@test.local');
  });

  it('blocks role-restricted routes for farmers', async () => {
    const farmer = await createUserWithSession('FARMER');
    const response = await request(app).get('/api/v1/users').set('Cookie', farmer.cookie);
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('requires authentication for protected routes', async () => {
    const response = await request(app).get('/api/v1/installations');
    expect(response.status).toBe(401);
  });
});
