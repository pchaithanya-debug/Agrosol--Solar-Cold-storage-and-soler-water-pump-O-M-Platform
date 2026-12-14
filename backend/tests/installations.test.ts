import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { SensorModel } from '../src/models/Sensor';
import { ServiceScheduleModel } from '../src/models/ServiceSchedule';
import { createInstallation, createUserWithSession, app, type TestUser } from './helpers/http';
import { setupTestDb, teardownTestDb } from './helpers/db';

let owner: TestUser;
let otherOwner: TestUser;
let farmer: TestUser;
let otherFarmer: TestUser;
let admin: TestUser;

beforeAll(async () => {
  await setupTestDb();
  owner = await createUserWithSession('OWNER');
  otherOwner = await createUserWithSession('OWNER');
  farmer = await createUserWithSession('FARMER');
  otherFarmer = await createUserWithSession('FARMER');
  admin = await createUserWithSession('SUPER_ADMIN');
});

afterAll(async () => {
  await teardownTestDb();
});

describe('installations', () => {
  it('registers a cold storage installation and provisions sensors and a preventive schedule', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });

    expect(installation.code).toMatch(/^CS-/);
    expect(installation.type).toBe('COLD_STORAGE');
    expect(installation.operationalStatus).toBe('OPERATIONAL');
    expect(String(installation.farmer)).toBe(farmer.id);

    const sensors = await SensorModel.find({ installation: installation.id }).lean();
    expect(sensors.map((sensor) => sensor.type).sort()).toEqual(
      ['BATTERY', 'COOLING', 'DOOR', 'HUMIDITY', 'SOLAR_POWER', 'TEMPERATURE'].sort(),
    );
    expect(sensors.every((sensor) => sensor.status === 'ONLINE')).toBe(true);

    const schedules = await ServiceScheduleModel.find({ installation: installation.id }).lean();
    expect(schedules).toHaveLength(1);
    expect(schedules[0].basis).toBe('DATE');
  });

  it('scopes the installation list to the owner and assigned farmer', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });

    const ownerList = await request(app).get('/api/v1/installations').set('Cookie', owner.cookie);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.data.some((item: { id: string }) => item.id === installation.id)).toBe(true);

    const farmerList = await request(app).get('/api/v1/installations').set('Cookie', farmer.cookie);
    expect(farmerList.status).toBe(200);
    expect(farmerList.body.data.every((item: { farmer: string | { id: string } }) => {
      const farmerId = typeof item.farmer === 'string' ? item.farmer : item.farmer?.id;
      return farmerId === farmer.id;
    })).toBe(true);

    const outsiderList = await request(app).get('/api/v1/installations').set('Cookie', otherOwner.cookie);
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.body.data.some((item: { id: string }) => item.id === installation.id)).toBe(false);

    const adminList = await request(app).get('/api/v1/installations').set('Cookie', admin.cookie);
    expect(adminList.body.data.some((item: { id: string }) => item.id === installation.id)).toBe(true);
  });

  it('returns full installation detail with sensors to authorised users only', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });

    const detail = await request(app).get(`/api/v1/installations/${installation.id}`).set('Cookie', owner.cookie);
    expect(detail.status).toBe(200);
    expect(detail.body.data.installation.id).toBe(installation.id);
    expect(detail.body.data.sensors).toHaveLength(6);
    expect(detail.body.data.schedules).toHaveLength(1);

    const assignedFarmer = await request(app).get(`/api/v1/installations/${installation.id}`).set('Cookie', farmer.cookie);
    expect(assignedFarmer.status).toBe(200);

    const forbidden = await request(app).get(`/api/v1/installations/${installation.id}`).set('Cookie', otherOwner.cookie);
    expect(forbidden.status).toBe(403);

    const forbiddenFarmer = await request(app).get(`/api/v1/installations/${installation.id}`).set('Cookie', otherFarmer.cookie);
    expect(forbiddenFarmer.status).toBe(403);
  });

  it('validates the payload before creating an installation', async () => {
    const response = await request(app)
      .post('/api/v1/installations')
      .set('Cookie', owner.cookie)
      .send({ name: 'Broken', type: 'COLD_STORAGE', location: { village: 'Nowhere' } });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.some((detail: { path: string }) => detail.path === 'location.latitude')).toBe(true);
  });
});
