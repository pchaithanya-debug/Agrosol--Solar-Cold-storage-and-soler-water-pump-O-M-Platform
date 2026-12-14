import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MaintenanceRecordModel } from '../src/models/MaintenanceRecord';
import { app, createInstallation, createUserWithSession, type TestUser } from './helpers/http';
import { setupTestDb, teardownTestDb } from './helpers/db';

let owner: TestUser;
let farmer: TestUser;
let technician: TestUser;
let otherTechnician: TestUser;
let otherOwner: TestUser;
let installationId: string;

beforeAll(async () => {
  await setupTestDb();
  owner = await createUserWithSession('OWNER');
  otherOwner = await createUserWithSession('OWNER');
  farmer = await createUserWithSession('FARMER');
  technician = await createUserWithSession('TECHNICIAN');
  otherTechnician = await createUserWithSession('TECHNICIAN');
  const installation = await createInstallation(owner.cookie, { farmer: farmer.id });
  installationId = installation.id;
});

afterAll(async () => {
  await teardownTestDb();
});

async function createRequest(title: string) {
  const response = await request(app)
    .post('/api/v1/maintenance')
    .set('Cookie', farmer.cookie)
    .send({ installation: installationId, title, description: 'Please inspect', priority: 'HIGH' });
  expect(response.status).toBe(201);
  return response.body.data;
}

describe('maintenance workflow', () => {
  it('runs the full request lifecycle with technician assignment and a service record', async () => {
    const requestDoc = await createRequest('Compressor inspection');
    expect(requestDoc.status).toBe('OPEN');
    expect(requestDoc.source).toBe('MANUAL');

    const assigned = await request(app)
      .post(`/api/v1/maintenance/${requestDoc.id}/assign`)
      .set('Cookie', owner.cookie)
      .send({ technicianId: technician.id, notes: 'Please visit tomorrow' });
    expect(assigned.status).toBe(200);
    expect(assigned.body.data.status).toBe('ASSIGNED');
    expect(String(assigned.body.data.assignedTechnician.id ?? assigned.body.data.assignedTechnician)).toBe(technician.id);

    const technicianList = await request(app).get('/api/v1/maintenance').set('Cookie', technician.cookie);
    expect(technicianList.status).toBe(200);
    expect(technicianList.body.data.some((item: { id: string }) => item.id === requestDoc.id)).toBe(true);

    const otherTechnicianList = await request(app).get('/api/v1/maintenance').set('Cookie', otherTechnician.cookie);
    expect(otherTechnicianList.body.data.some((item: { id: string }) => item.id === requestDoc.id)).toBe(false);

    const started = await request(app)
      .patch(`/api/v1/maintenance/${requestDoc.id}/status`)
      .set('Cookie', technician.cookie)
      .send({ status: 'IN_PROGRESS', note: 'On site' });
    expect(started.status).toBe(200);
    expect(started.body.data.status).toBe('IN_PROGRESS');

    const record = await request(app)
      .put(`/api/v1/maintenance/${requestDoc.id}/record`)
      .set('Cookie', technician.cookie)
      .send({
        diagnosis: 'Condenser coils clogged with dust',
        activities: [{ description: 'Cleaned condenser coils' }],
        componentsReplaced: [{ name: 'Air filter', quantity: 1, unitCostPaise: 45000 }],
        labourCostPaise: 50000,
      });
    expect(record.status).toBe(200);
    expect(record.body.data.diagnosis).toContain('Condenser');

    const resolved = await request(app)
      .patch(`/api/v1/maintenance/${requestDoc.id}/status`)
      .set('Cookie', technician.cookie)
      .send({ status: 'RESOLVED', resolutionNotes: 'Coils cleaned, temperature stable.' });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.status).toBe('RESOLVED');
    expect(resolved.body.data.resolvedAt).toBeTruthy();

    const storedRecord = await MaintenanceRecordModel.findOne({ request: requestDoc.id }).lean();
    expect(storedRecord?.completedAt).toBeTruthy();

    const closed = await request(app)
      .patch(`/api/v1/maintenance/${requestDoc.id}/status`)
      .set('Cookie', owner.cookie)
      .send({ status: 'CLOSED', note: 'Verified on site' });
    expect(closed.status).toBe(200);
    expect(closed.body.data.status).toBe('CLOSED');
  });

  it('rejects invalid status transitions and missing resolution notes', async () => {
    const requestDoc = await createRequest('Pump alignment');
    await request(app)
      .post(`/api/v1/maintenance/${requestDoc.id}/assign`)
      .set('Cookie', owner.cookie)
      .send({ technicianId: technician.id })
      .expect(200);

    const skipAhead = await request(app)
      .patch(`/api/v1/maintenance/${requestDoc.id}/status`)
      .set('Cookie', technician.cookie)
      .send({ status: 'RESOLVED', resolutionNotes: 'Done' });
    expect(skipAhead.status).toBe(400);
    expect(skipAhead.body.error.code).toBe('INVALID_TRANSITION');

    await request(app)
      .patch(`/api/v1/maintenance/${requestDoc.id}/status`)
      .set('Cookie', technician.cookie)
      .send({ status: 'IN_PROGRESS' })
      .expect(200);

    const noNotes = await request(app)
      .patch(`/api/v1/maintenance/${requestDoc.id}/status`)
      .set('Cookie', technician.cookie)
      .send({ status: 'RESOLVED' });
    expect(noNotes.status).toBe(400);
    expect(noNotes.body.error.code).toBe('RESOLUTION_REQUIRED');
  });

  it('prevents unauthorised owners from assigning technicians', async () => {
    const requestDoc = await createRequest('Door seal check');
    const response = await request(app)
      .post(`/api/v1/maintenance/${requestDoc.id}/assign`)
      .set('Cookie', otherOwner.cookie)
      .send({ technicianId: technician.id });
    expect(response.status).toBe(403);
  });

  it('lists the preventive service schedule created with the installation', async () => {
    const response = await request(app).get('/api/v1/maintenance/schedules').set('Cookie', owner.cookie);
    expect(response.status).toBe(200);
    expect(response.body.data.some((schedule: { installation: { id?: string; _id?: string } }) => {
      const id = schedule.installation?.id ?? schedule.installation?._id;
      return id === installationId;
    })).toBe(true);
  });
});
