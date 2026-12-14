import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { FinancingPlanModel } from '../src/models/FinancingPlan';
import { LoanApplicationModel } from '../src/models/LoanApplication';
import { RepaymentScheduleModel } from '../src/models/RepaymentSchedule';
import { PaymentModel } from '../src/models/Payment';
import { SubsidyModel } from '../src/models/Subsidy';
import { app, createInstallation, createUserWithSession, type TestUser } from './helpers/http';
import { setupTestDb, teardownTestDb } from './helpers/db';

let owner: TestUser;
let farmer: TestUser;
let otherFarmer: TestUser;
let finance: TestUser;
let planId: string;

beforeAll(async () => {
  await setupTestDb();
  owner = await createUserWithSession('OWNER');
  farmer = await createUserWithSession('FARMER');
  otherFarmer = await createUserWithSession('FARMER');
  finance = await createUserWithSession('FINANCE');

  const plan = await FinancingPlanModel.create({
    name: 'Test Cold Chain Loan',
    description: 'Test plan',
    annualInterestRate: 8,
    tenureMonths: 12,
    frequency: 'MONTHLY',
    subsidyPercent: 25,
    minAmountPaise: 1_000_000,
    maxAmountPaise: 50_000_000,
    minDownPaymentPercent: 10,
    processingFeePercent: 0,
    active: true,
  });
  planId = String(plan._id);
});

afterAll(async () => {
  await teardownTestDb();
});

async function applyFor(installationId: string, overrides: Record<string, unknown> = {}) {
  return request(app)
    .post('/api/v1/financing/loans')
    .set('Cookie', farmer.cookie)
    .send({
      installationId,
      planId,
      equipmentCostPaise: 10_000_000,
      requestedAmountPaise: 8_000_000,
      downPaymentPaise: 1_000_000,
      purpose: 'Compressor upgrade',
      ...overrides,
    });
}

describe('financing', () => {
  it('approves a loan end to end, generating subsidy, schedule and outstanding balance', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });
    const application = await applyFor(installation.id);
    expect(application.status).toBe(201);
    const loanId = application.body.data.id;
    expect(application.body.data.status).toBe('SUBMITTED');
    expect(application.body.data.code).toMatch(/^LOAN-/);

    const review = await request(app)
      .post(`/api/v1/financing/loans/${loanId}/review`)
      .set('Cookie', finance.cookie)
      .send({ action: 'APPROVE', approvedAmountPaise: 8_000_000, notes: 'Verified' });
    expect(review.status).toBe(200);
    expect(review.body.data.loan.status).toBe('APPROVED');
    expect(review.body.data.loan.subsidyPaise).toBe(2_000_000);
    expect(review.body.data.loan.principalPaise).toBe(6_000_000);
    expect(review.body.data.schedule.instalments).toHaveLength(12);
    expect(review.body.data.subsidy.status).toBe('APPROVED');

    const stored = await LoanApplicationModel.findById(loanId).lean();
    expect(stored?.outstandingBalancePaise).toBe(review.body.data.loan.totalPayablePaise);

    const schedule = await RepaymentScheduleModel.findOne({ loan: loanId }).lean();
    expect(schedule?.instalments.length).toBe(12);

    const payment = await request(app)
      .post('/api/v1/financing/payments')
      .set('Cookie', finance.cookie)
      .send({ loanId, amountPaise: 100_000, method: 'UPI', reference: 'TEST-UPI-001' });
    expect(payment.status).toBe(201);
    expect(payment.body.data.payment.amountPaise).toBe(100_000);

    const paymentDoc = await PaymentModel.findOne({ loan: loanId }).lean();
    expect(paymentDoc?.reference).toBe('TEST-UPI-001');

    const afterPayment = await LoanApplicationModel.findById(loanId).lean();
    expect(afterPayment?.outstandingBalancePaise).toBeLessThan(stored?.outstandingBalancePaise ?? 0);

    const subsidy = await SubsidyModel.findOne({ loan: loanId }).lean();
    expect(subsidy?.amountPaise).toBe(2_000_000);
  });

  it('rejects applications with insufficient down payment', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });
    const response = await applyFor(installation.id, { downPaymentPaise: 0 });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('DOWN_PAYMENT_REQUIRED');
  });

  it('prevents a farmer from applying for an installation they do not own', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: otherFarmer.id });
    const response = await applyFor(installation.id);
    expect(response.status).toBe(403);
  });

  it('requires a reason to reject and records the decision', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });
    const application = await applyFor(installation.id);
    const loanId = application.body.data.id;

    const missingReason = await request(app)
      .post(`/api/v1/financing/loans/${loanId}/review`)
      .set('Cookie', finance.cookie)
      .send({ action: 'REJECT' });
    expect(missingReason.status).toBe(400);
    expect(missingReason.body.error.code).toBe('REASON_REQUIRED');

    const rejected = await request(app)
      .post(`/api/v1/financing/loans/${loanId}/review`)
      .set('Cookie', finance.cookie)
      .send({ action: 'REJECT', rejectionReason: 'Incomplete land records' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.loan.status).toBe('REJECTED');
    expect(rejected.body.data.loan.rejectionReason).toBe('Incomplete land records');
  });

  it('prevents farmers from reviewing their own applications', async () => {
    const installation = await createInstallation(owner.cookie, { farmer: farmer.id });
    const application = await applyFor(installation.id);
    const response = await request(app)
      .post(`/api/v1/financing/loans/${application.body.data.id}/review`)
      .set('Cookie', farmer.cookie)
      .send({ action: 'APPROVE' });
    expect(response.status).toBe(403);
  });
});
