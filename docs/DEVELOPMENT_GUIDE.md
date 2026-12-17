# Sunphora Development Guide

## 1. Repository layout

```
backend/
  src/
    app.ts                 Express app assembly
    server.ts              HTTP, Socket.IO, jobs, MQTT, shutdown
    constants.ts           Enums, thresholds, permissions
    config/                env and database
    models/                Mongoose schemas and plugins
    validators/            Zod request schemas
    middleware/            auth, validation, errors, rate limits, sanitisation
    services/              Business logic
    controllers/           Thin HTTP adapters
    routes/                Route definitions
    simulator/             Physical model and standalone runner
    seed/                  Demo data
    docs/                  OpenAPI document
    utils/                 Errors, responses, money, ids, tokens, cookies
  tests/                   Vitest + Supertest integration tests
frontend/
  app/                     Next.js App Router routes
  components/              Shared UI
  lib/                     API client, formatting, sockets
docs/                      Product and operations documentation
```

## 2. Backend conventions

- CommonJS TypeScript. Do not add `"type": "module"`.
- `tsx watch` for development, `tsc` for builds.
- Controllers stay thin: validate, call a service, shape the response.
- Services own authorization, state transitions and persistence.
- All routes are mounted under `/api/v1`.
- Use `AppError` helpers (`forbidden`, `notFound`, `conflict`, `unprocessable`) instead of throwing raw errors.
- Use `asyncHandler` for async route handlers.
- Wrap success responses with `ok`, `created` or `paginated`.
- Never accept client-supplied monetary totals. Compute them server-side from integer paise.
- Do not trust client timestamps. Clamp future readings.
- Write an audit entry for state-changing operations that matter.

### Adding an endpoint

1. Define the Zod schema in `src/validators`.
2. Implement the service method, including authorization and ownership checks.
3. Add a thin controller method.
4. Register the route with the correct `authenticate` / `authorize` / `validate` middleware.
5. Document the endpoint in `src/docs/openapi.ts` and `docs/API_DOCUMENTATION.md`.
6. Add an integration test in `backend/tests`.
7. Run `npm run typecheck` and `npm test`.

### Error format

```ts
import { AppError, forbidden } from '../utils/AppError';

if (actor.role !== 'SUPER_ADMIN') {
  throw forbidden('Only administrators can perform this action');
}
```

## 3. Frontend conventions (Next.js App Router)

This project uses a newer Next.js major than most training data. Before writing frontend code, read the version-matched docs in `frontend/node_modules/next/dist/docs/`.

- Middleware is implemented as `proxy.ts` in current Next.js versions.
- Route params, search params and cookies are async.
- Prefer server components for static shells and client components for interactive views.
- Use the shared API client in `lib/api.ts`; it sends cookies with `credentials: 'include'`.
- Do not store tokens in browser storage.
- Use TanStack Query for server state, React Hook Form + Zod for forms, Recharts for charts, Leaflet for maps, Sonner for toasts.
- Follow `docs/UI_DESIGN_SYSTEM.md`: light enterprise theme, green accent, restrained borders, accessible contrast.
- Format money with the shared INR formatter; never render raw paise.
- All demo telemetry must display a simulated indicator.

### Suggested folder conventions

```
app/(auth)/login
app/(app)/dashboard
app/(app)/installations
app/(app)/monitoring
app/(app)/alerts
app/(app)/maintenance
app/(app)/analytics
app/(app)/financing
app/(app)/reports
app/(app)/users
app/(app)/settings
components/ui
components/charts
components/layout
lib/api
lib/socket
lib/format
```

## 4. Authentication flow

1. Login posts credentials to `/api/v1/auth/login`.
2. The API sets `sunphora_access` and `sunphora_refresh` cookies.
3. The frontend calls `/auth/me` on load.
4. A 401 triggers one refresh attempt; concurrent failures should share a single refresh promise.
5. Logout posts to `/auth/logout` and clears local query caches.

The API also supports a bearer access token for non-browser clients.

## 5. Fault engine

- Rule definitions live in `services/faultEngine.ts`.
- Runtime configuration lives in the `FaultRule` collection and is cached for 30 seconds.
- `durationSeconds` debounces transient spikes.
- Conditions are tracked per installation and rule in memory.
- When a condition clears, an open alert is resolved automatically.
- Critical rules can call `maintenanceService.createFromAlert`.
- Installation status is recomputed from open alerts and sensor silence after every evaluation.

When adding a rule:

1. Add a definition to `RULES`.
2. Use the installation thresholds, not hard-coded limits.
3. Add the rule key to the seed.
4. Add a simulator scenario if it needs a demonstration.
5. Test the trigger and the auto-resolution path.

## 6. Simulator

`simulator/engine.ts` models each installation with battery, solar, temperature, humidity, flow, motor temperature and pump status. It respects local daylight and applies scenario modifiers.

Ways to run it:

- **In-process** - `SIM_ENABLED=true` starts it with the API.
- **Standalone** - `npm run sim` runs it as a separate process.
- **Per installation** - `POST /installations/:id/simulate`.
- **Global tick** - `POST /simulation/tick`.

Scenarios: `NORMAL`, `HIGH_TEMPERATURE`, `LOW_BATTERY`, `DOOR_OPEN`, `COOLING_FAILURE`, `PUMP_FAILURE`, `LOW_FLOW`, `MOTOR_OVERHEAT`, `LOW_SOLAR`, `SENSOR_FAILURE`.

Rules:

- Never run the in-process and standalone simulator against the same database.
- Every simulated reading is labelled `SIMULATED` and `simulated: true`.
- Simulation scenario history is stored in `SimulationScenario`.

## 7. Money

- Store integer paise.
- Use `utils/money.ts` for formatting and amortisation.
- The amortisation generator uses integer arithmetic and puts the rounding remainder in the final instalment.
- Never round intermediate currency values with floats.

## 8. Database

- Mongoose schemas live in `models`.
- JSON transforms map `_id` to `id`.
- The readings collection is indexed by installation and time.
- There are no multi-document transactions. Use state guards, ordered writes and compensation.
- Finance approval creates the schedule before saving the loan and deletes the schedule if the loan save fails.

## 9. Background jobs

Started in `server.ts`:

- Sensor silence check every 60 seconds.
- Preventive schedule check every 10 minutes.
- Alert escalation every 5 minutes.

Jobs must be idempotent and safe to run concurrently with API requests.

## 10. Testing philosophy

- Test authorization and ownership, not only happy paths.
- Test state machines at the boundary.
- Test money math with integer expectations.
- Prefer integration tests through HTTP against a real test database.
- Keep test data isolated by dropping `sunphora_test` before each file.

See [TESTING_GUIDE.md](TESTING_GUIDE.md).

## 11. Git hygiene

- Never commit `.env`.
- Keep commits focused.
- Do not commit generated `.next`, `dist` or `node_modules` output.
- Update documentation when behaviour changes.
