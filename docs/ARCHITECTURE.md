# Architecture — Sunphora

## 1. High-Level Topology

```
┌──────────────────────────────┐        REST /api/v1 (same-origin rewrite)        ┌──────────────────────────────┐
│ Next.js 16 Frontend (:3000)  │ ───────────────────────────────────────────────▶ │ Express API (:4000)          │
│ App Router · RSC + client    │        Socket.IO (wss / polling fallback)        │ REST · JWT cookies · RBAC    │
│ TanStack Query · Recharts    │ ◀─────────────────────────────────────────────── │ Socket.IO · Swagger          │
└──────────────────────────────┘                                                   └──────────┬───────────────────┘
                                                                                              │ Mongoose
                                                                                   ┌──────────▼───────────────────┐
                                                                                   │ MongoDB (:27017)             │
                                                                                   │ sunphora / sunphora_test       │
                                                                                   └──────────▲───────────────────┘
              ┌─────────────────────────────┐      optional MQTT      ┌───────────┴───────────────────┐
              │ Sensor Simulator (worker)   │ ─────────────────────▶ │ Mosquitto broker (optional)   │
              │ background + standalone CLI │                        │ sunphora/{id}/sensors/...      │
              └─────────────────────────────┘                        └───────────────────────────────┘
```

- Frontend talks to the backend through a Next.js **rewrite** (`/api/v1/*` → `http://localhost:4000/api/v1/*`),
  so cookies are same-origin and no browser CORS config is required for REST. CORS is still
  configured server-side for direct integrations and is allow-listed.
- Socket.IO connects directly to the API origin with credentials; access token is read from
  the HTTP-only cookie during the handshake.
- Swagger UI is served at `/api/docs`.

## 2. Backend Layering

```
routes → controllers (HTTP, validation trigger, response shaping)
       → services (business logic, authorization/ownership, orchestration)
       → models (Mongoose schemas, indexes, validation)
       → repositories (focused reusable queries: readings, alerts)
```

Rules:

- Controllers never contain domain logic; they call services and return enveloped responses.
- Services own RBAC/ownership decisions; route middleware provides coarse role guards.
- Cross-cutting: `middleware/` (auth, authorize, validate, error, origin check, rate limit),
  `utils/` (AppError, async handler, pagination, money, ids), `config/` (env, db).
- All responses: `{ success, data, meta? }` or `{ success:false, error:{code,message,details?} }`.
- All input validated with Zod at the edge; malformed payloads → HTTP 400/422.

### Versioned REST surface (summary)

| Area | Base |
|------|------|
| Auth | `/api/v1/auth` |
| Users | `/api/v1/users` |
| Installations & monitoring | `/api/v1/installations` |
| Alerts | `/api/v1/alerts` |
| Fault rules | `/api/v1/fault-rules` |
| Health | `/api/v1/installations/:id/health` |
| Maintenance | `/api/v1/maintenance`, `/api/v1/service-schedules` |
| Financing | `/api/v1/financing/plans`, `/api/v1/financing/loans`, `/api/v1/financing/payments` |
| Notifications | `/api/v1/notifications` |
| Analytics | `/api/v1/analytics` |
| Reports | `/api/v1/reports/:kind.(csv|pdf)` |
| Simulation | `/api/v1/simulation` |
| Settings | `/api/v1/settings` |
| Audit | `/api/v1/audit-logs` |
| Healthcheck | `/api/v1/health` |

## 3. Frontend Layering

```
app/(auth)/login, register
app/(dashboard)/layout — Sidebar + Header + providers
app/(dashboard)/<route>/page — client pages using TanStack Query
components/ui — design-system primitives
components/layout — sidebar, header, breadcrumbs
components/dashboard — KPI cards, gauges, chart cards, alert lists
features/shared hooks + query keys
lib/api.ts — fetch client (credentials, envelope, 401→refresh→retry)
lib/socket.ts — Socket.IO client
lib/format.ts, lib/constants.ts
types/ — API contracts shared with backend semantics
proxy.ts — optimistic auth redirect (Next 16 proxy convention)
```

- Interactive data screens are Client Components using TanStack Query. The dashboard root
  shell is a Server Component; all data is fetched through authenticated REST.
- Charts use Recharts; motion uses Framer Motion with `prefers-reduced-motion` honored.
- Maps use Leaflet + OSM tiles, dynamically imported `ssr:false`, with a list fallback.

## 4. Real-Time Pipeline

```
Simulator tick ─▶ ingestReadings(service) ─▶ SensorReading.insertMany
                                        ├─▶ Sensor.lastValue/lastSeenAt
                                        ├─▶ FaultEngine.evaluate ─▶ Alert upsert
                                        │                          ├─▶ Notification (owner/farmer/admins)
                                        │                          └─▶ Auto maintenance (critical rules)
                                        ├─▶ HealthService (throttled) ─▶ EquipmentHealth
                                        ├─▶ Installation totals (water litres, operating hours)
                                        └─▶ RealtimeBus.emit → Socket.IO rooms
Frontend: socket event → TanStack Query invalidation / cache patch → charts & KPI refresh
Polling fallback: 15–30s refetchInterval on monitoring queries
```

Socket rooms: `user:{id}`, `role:{ROLE}`, `installation:{id}`, `admins`. Private installation
rooms require an authorized `installation:subscribe` message validated server-side.

## 5. Simulator

- `SimulatorEngine` is a singleton background loop in the API process (enabled by
  `SIM_ENABLED=1`) and also runnable standalone (`npm run sim`). It is not tied to HTTP requests.
- State per installation keeps temperature/humidity random-walk, battery charge, pump run state,
  scenario transitions. Solar follows a daylight curve scaled by capacity and scenario.
- Cumulative volumes/hours are derived by the ingestion service from flow × elapsed time.
- Scenario control persists both on the installation and in `SimulationScenario` for audit.
- If MQTT is enabled the engine publishes to the broker and the subscriber performs ingestion;
  otherwise it calls ingestion directly.

## 6. Security Model

- Access JWT (15 min) and refresh JWT (7 days) as `HttpOnly`, `SameSite=Lax`, `Secure` (prod)
  cookies. Refresh tokens rotate on use. Secrets only from env.
- `authenticate` middleware loads the user on each request (revocation-aware).
- `authorize(...roles)` for coarse guards; services enforce ownership
  (owner/farmer/technician assignment) and throw 403/404 appropriately.
- Non-GET requests validate `Origin` against the allow-list (CSRF mitigation) in addition to
  SameSite cookies. Helmet, compression, rate limits, `express.json` size cap, and a sanitizer
  guard against `$`/dotted NoSQL operators in user input.
- Audit log stores actor, action, entity, IP; never secrets.

## 7. Data & Precision

- Monetary values stored as **integer paise**; all arithmetic in integers (rounding on the last
  instalment) to avoid floating point drift. UI formats INR.
- Sensor readings are their own collection with compound indexes (`installation+recordedAt`,
  `installation+sensorType+recordedAt`) to support time-series queries; never embedded unbounded.
- Money-critical finance writes use guarded state transitions and compensating updates. If the
  deployment is a replica set, wrap in a Mongoose session transaction; standalone MongoDB is the
  documented alternative.

## 8. Deployment Shape

- Local: `mongod`, backend `:4000`, simulator (in-process or `npm run sim`), frontend `:3000`.
- Optional cloud: Vercel Hobby (frontend), Render free (backend), Atlas M0 (DB). Free tiers sleep,
  cap storage, and do not guarantee uptime — the app remains fully runnable locally.

## 9. Key Trade-offs & Decisions

| Decision | Rationale |
|----------|-----------|
| Rewrite proxy instead of direct cross-origin REST | Same-origin cookies, no CORS friction, simpler CSRF story |
| Simulator inside API process + standalone runner | Single deployment for demo, still decoupled from requests |
| Code-defined rule logic + DB-stored config | Safe, testable detection with admin-configurable thresholds |
| Integer paise | Exact money math without Decimal128 driver friction in JSON |
| SWR-style polling fallback | Works when WebSockets are blocked or the API sleeps |
| No paid map/SMS/email | ₹0 constraint; notification layer is in-app with optional providers |
