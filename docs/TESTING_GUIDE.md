# Sunphora Testing Guide

## 1. Backend tests

Stack: Vitest + Supertest against a real MongoDB test database.

```powershell
cd backend
npm test
```

The test environment is configured in `vitest.config.ts` and `tests/setup.ts`:

- `NODE_ENV=test`
- database `mongodb://127.0.0.1:27017/sunphora_test`
- test JWT secrets
- simulation and MQTT disabled
- rate limiting skipped

Each test file drops the test database in `beforeAll`, so it starts from a clean state. Files run serially to avoid cross-file interference. MongoDB must be running.

### Current suites

| File | Coverage |
| --- | --- |
| `tests/auth.test.ts` | Registration, HttpOnly cookies, duplicate email, invalid credentials, refresh, role restriction, unauthenticated access |
| `tests/installations.test.ts` | Creation, sensor provisioning, preventive schedule provisioning, owner/farmer/admin scoping, detail access, validation |
| `tests/telemetry.test.ts` | Service-key enforcement, ingestion, alert creation, auto work order, automatic recovery, water accumulation |
| `tests/maintenance.test.ts` | Full lifecycle, assignment, technician scoping, invalid transitions, resolution requirements, unauthorized assignment, schedules |
| `tests/finance.test.ts` | Application, approval, subsidy, schedule generation, payments, outstanding balance, down payment rules, ownership, rejection |

### Helpers

- `tests/helpers/db.ts` - connect, drop, disconnect, invalidate rule cache.
- `tests/helpers/http.ts` - app instance, user factory, login/cookie helper, installation factory.

### Writing a test

```ts
import { afterAll, beforeAll, expect, it } from 'vitest';
import request from 'supertest';
import { app, createUserWithSession } from './helpers/http';
import { setupTestDb, teardownTestDb } from './helpers/db';

let owner;

beforeAll(async () => {
  await setupTestDb();
  owner = await createUserWithSession('OWNER');
});

afterAll(async () => {
  await teardownTestDb();
});

it('lists installations for the owner', async () => {
  const response = await request(app).get('/api/v1/installations').set('Cookie', owner.cookie);
  expect(response.status).toBe(200);
});
```

### Testing rules

- Assert on status codes and error codes, not only messages.
- Create users for each role instead of bypassing authorization.
- For telemetry alerts, set `durationSeconds: 0` in the fault rule and call `invalidateRuleCache()`.
- Use timestamps within the sensor silence window when the test expects an online installation.
- Do not depend on seeded production data.

## 2. Type checking

```powershell
cd backend
npm run typecheck
```

Tests are excluded from `tsconfig.json`; Vitest transpiles them separately.

## 3. Frontend tests

Configured with Vitest + React Testing Library and Playwright:

- `vitest.config.mts` — jsdom environment, React plugin, `@` alias, setup file.
- `vitest.setup.ts` — registers `@testing-library/jest-dom` matchers.
- `playwright.config.ts` — Chromium project, base URL from `PLAYWRIGHT_BASE_URL` (default `http://127.0.0.1:3000`).

Commands:

```powershell
cd frontend
npm test          # unit tests (vitest run)
npm run test:watch
npm run typecheck
npm run lint
npm run test:e2e  # requires the frontend (and backend for authenticated flows)
```

### Component test focus

- Money and date formatters.
- Reference and class-name helpers.
- Shared status badges.
- Role-gated navigation (planned).
- Table filters and empty states (planned).
- Simulated-data labels (planned).

### End-to-end focus

Implemented smoke tests in `frontend/e2e/auth.spec.ts`:

1. Unauthenticated visitors are redirected to `/login`.
2. The login form renders with email, password and submit controls.

Planned live flows against the seeded backend:

1. Login as owner and see the dashboard.
2. Register an installation and confirm sensors appear.
3. Trigger a simulator scenario and see a live alert.
4. Acknowledge and resolve the alert.
5. Assign a technician and progress a work order.
6. Apply for financing as a farmer.
7. Approve as finance and record a payment.
8. Download a CSV report.
9. Verify a farmer cannot open admin routes.

## 4. Manual test checklist

### Authentication

- Register, logout, login.
- Refresh after access token expiry.
- Change password and sign in with the new password.
- Deactivated user cannot sign in.

### Roles

- Farmer sees only assigned installations.
- Owner sees only owned installations.
- Technician sees only assigned tasks.
- Finance sees financing and analytics but cannot manage installations.

### Telemetry

- Readings appear in history with correct units.
- Hour and day buckets aggregate.
- High temperature raises a critical alert.
- Recovery resolves the alert automatically.
- Stopping telemetry eventually marks sensors offline.

### Maintenance

- Manual request lifecycle.
- Assignment notifies the technician.
- Resolving requires notes.
- Cancelling requires a reason.
- Service record totals are computed from parts, expenses and labour.

### Financing

- Minimum down payment enforced.
- Approval generates subsidy and schedule.
- Payment cannot exceed the instalment remainder.
- Outstanding balance decreases.
- Rejection requires a reason.

### Reports

- CSV opens correctly in Excel with Indian characters.
- PDF installation report renders.

## 5. Continuous integration suggestion

A minimal GitHub Actions workflow can run:

```yaml
- run: npm ci
  working-directory: backend
- run: npm run typecheck
  working-directory: backend
- run: npm test
  working-directory: backend
```

Provide MongoDB with a service container or use a hosted test database. Keep secrets out of the workflow for forks.

## 6. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Tests hang on connect | MongoDB not running | Start MongoDB |
| Duplicate key errors between files | A previous file did not drop the DB | Run `npm test` again; ensure `fileParallelism` is false |
| Alert not created in test | Debounce duration not zero | Set `durationSeconds: 0` and invalidate the cache |
| Installation becomes `OFFLINE` unexpectedly | Ingestion timestamps older than the silence window | Use current timestamps |
| Login fails in tests | `.env` secrets or database override | Check `tests/setup.ts` runs before app imports |
