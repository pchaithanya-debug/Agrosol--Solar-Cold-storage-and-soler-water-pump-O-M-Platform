import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { FaultRuleModel } from '../src/models/FaultRule';
import { AlertModel } from '../src/models/Alert';
import { MaintenanceRequestModel } from '../src/models/MaintenanceRequest';
import { SensorModel } from '../src/models/Sensor';
import { InstallationModel } from '../src/models/Installation';
import { invalidateRuleCache } from '../src/services/faultEngine';
import { app, createInstallation, createUserWithSession, type TestUser } from './helpers/http';
import { setupTestDb, teardownTestDb } from './helpers/db';

const SERVICE_KEY = 'test-sim-key';

let owner: TestUser;
let farmer: TestUser;

beforeAll(async () => {
  await setupTestDb();
  owner = await createUserWithSession('OWNER');
  farmer = await createUserWithSession('FARMER');
  await FaultRuleModel.create({
    key: 'CS_TEMP_HIGH',
    name: 'Cold storage temperature above maximum',
    installationType: 'COLD_STORAGE',
    sensorType: 'TEMPERATURE',
    operator: 'GT',
    severity: 'CRITICAL',
    durationSeconds: 0,
    autoMaintenance: true,
    maintenancePriority: 'CRITICAL',
  });
  invalidateRuleCache();
});

afterAll(async () => {
  await teardownTestDb();
});

describe('telemetry ingestion', () => {
  it('requires a service key or an authorised user', async () => {
    const installation = await createInstallation(owner.cookie);
    const response = await request(app).post('/api/v1/telemetry/ingest').send({
      installationId: installation.id,
      readings: [{ sensorType: 'TEMPERATURE', value: 5 }],
    });
    expect(response.status).toBe(401);
  });

  it('stores readings, creates an alert, auto work order and updates installation status', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });
    const recordedAt = new Date(Date.now() - 30 * 1000);

    const response = await request(app)
      .post('/api/v1/telemetry/ingest')
      .set('x-service-key', SERVICE_KEY)
      .send({
        installationId: installation.id,
        source: 'SIMULATED',
        scenario: 'HIGH_TEMPERATURE',
        readings: [
          { sensorType: 'TEMPERATURE', value: 11.2, recordedAt },
          { sensorType: 'DOOR', value: 0, recordedAt },
          { sensorType: 'COOLING', value: 1, recordedAt },
        ],
      });

    expect(response.status).toBe(200);
    expect(response.body.data.inserted).toBe(3);
    expect(response.body.data.alertsCreated).toBeGreaterThanOrEqual(1);
    expect(response.body.data.status).toBe('CRITICAL');

    const alert = await AlertModel.findOne({ installation: installation.id, ruleKey: 'CS_TEMP_HIGH' }).lean();
    expect(alert).toBeTruthy();
    expect(alert?.severity).toBe('CRITICAL');
    expect(alert?.status).toBe('OPEN');

    const workOrder = await MaintenanceRequestModel.findOne({ installation: installation.id, source: 'ALERT' }).lean();
    expect(workOrder).toBeTruthy();

    const sensor = await SensorModel.findOne({ installation: installation.id, type: 'TEMPERATURE' }).lean();
    expect(sensor?.lastValue).toBe(11.2);
    expect(sensor?.status).toBe('ONLINE');

    const stored = await InstallationModel.findById(installation.id).lean();
    expect(stored?.operationalStatus).toBe('CRITICAL');
  });

  it('resolves the alert automatically when the condition clears', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });

    await request(app)
      .post('/api/v1/telemetry/ingest')
      .set('x-service-key', SERVICE_KEY)
      .send({ installationId: installation.id, readings: [{ sensorType: 'TEMPERATURE', value: 10.1 }] })
      .expect(200);

    const recovery = await request(app)
      .post('/api/v1/telemetry/ingest')
      .set('x-service-key', SERVICE_KEY)
      .send({ installationId: installation.id, readings: [{ sensorType: 'TEMPERATURE', value: 4.8 }] });

    expect(recovery.status).toBe(200);
    expect(recovery.body.data.status).toBe('OPERATIONAL');

    const alert = await AlertModel.findOne({ installation: installation.id, ruleKey: 'CS_TEMP_HIGH' }).lean();
    expect(alert?.status).toBe('RESOLVED');
    expect(alert?.resolvedAt).toBeTruthy();
  });

  it('accumulates pumped water and operating hours for water pumps', async () => {
    const installation = await createInstallation(owner.cookie, {
      type: 'WATER_PUMP',
      farmer: farmer.id,
      waterPump: { pumpModel: 'Test Pump', ratedFlowLpm: 50, headMeters: 40, motorRatedKw: 3.7, serviceIntervalHours: 500 },
    });

    const firstAt = new Date(Date.now() - 10 * 60 * 1000);
    await request(app)
      .post('/api/v1/telemetry/ingest')
      .set('x-service-key', SERVICE_KEY)
      .send({
        installationId: installation.id,
        readings: [
          { sensorType: 'FLOW', value: 50, recordedAt: firstAt },
          { sensorType: 'PUMP_STATUS', value: 1, recordedAt: firstAt },
        ],
      })
      .expect(200);

    await request(app)
      .post('/api/v1/telemetry/ingest')
      .set('x-service-key', SERVICE_KEY)
      .send({
        installationId: installation.id,
        readings: [
          { sensorType: 'FLOW', value: 50, recordedAt: new Date() },
          { sensorType: 'PUMP_STATUS', value: 1, recordedAt: new Date() },
        ],
      })
      .expect(200);

    const stored = await InstallationModel.findById(installation.id).lean();
    expect(stored?.waterPump?.totalWaterPumpedLitres).toBeCloseTo(500, 0);
    expect(stored?.waterPump?.totalOperatingHours).toBeCloseTo(0.1667, 2);
  });
});
