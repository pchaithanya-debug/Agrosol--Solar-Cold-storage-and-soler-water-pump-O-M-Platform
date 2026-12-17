# Software Requirements Specification (SRS) — Sunphora

**Product:** Sunphora — Smart Solar Agricultural Infrastructure Management Platform
**Version:** 1.0
**Status:** Implemented (v1.0)

## 1. Purpose

Sunphora is a centralized, intelligent web platform for operating and maintaining
decentralized solar-powered agricultural infrastructure — specifically solar cold-storage
units and solar water pumps. It unifies digital asset management, IoT telemetry (simulated
and hardware-ready), intelligent fault detection, maintenance operations, financing, and
analytics for five user roles.

## 2. Scope

In scope:

- Multi-role authentication and authorization.
- Infrastructure (installation) registry with cold-storage and water-pump specifics.
- Sensor simulation engine producing physically-consistent time-series data.
- Optional MQTT ingestion path for future physical hardware.
- Rule-based fault detection, alert lifecycle, duplicate suppression, escalation.
- Equipment health scoring (indicative, not certified diagnostics).
- Corrective and preventive maintenance workflows.
- Financing lifecycle: plans, applications, approval, subsidy, amortised repayment, payments.
- In-app notifications, analytics, geographic monitoring, CSV/PDF reporting, audit logging.
- Responsive, accessible, enterprise-grade SaaS UI.

Out of scope (explicit non-goals):

- Real bank transfers, payment-gateway settlement, or official subsidy disbursement.
- Certified equipment diagnostics or structural certification.
- Native mobile applications.
- Paid third-party services (maps, SMS, email, AI APIs). All optional integrations are free-tier.

## 3. Stakeholders and Roles

| Role | Core responsibilities |
|------|------------------------|
| Super Administrator | Platform-wide governance, users/roles, settings, fault thresholds, audit logs |
| Infrastructure Owner | Register/manage owned installations, monitor, request maintenance, view reports |
| Farmer | Monitor assigned assets, report faults, request maintenance, apply for financing, track repayments |
| Technician | Receive assignments, diagnose, record repairs/components/expenses, complete tasks |
| Financial Officer | Manage plans, review loan applications, subsidies, repayment schedules, payments, financial reports |

## 4. Functional Requirements

### FR-1 Authentication & User Management
Registration (Farmer by default), login, logout, refresh-token rotation, password change,
profile update, admin user CRUD, activation/deactivation, role assignment, search/filter.
All secrets in HTTP-only cookies; no tokens in localStorage. RBAC + record ownership enforced
server-side.

### FR-2 Infrastructure Management
Create/edit/view/deactivate installations; unique human-readable codes; type, capacity,
manufacturer, warranty, geo-location, owner/farmer assignment; cold-storage and water-pump
detail sub-documents; search and multi-filter; equipment history.

### FR-3 Cold-Storage Monitoring
Temperature, humidity, solar generation, battery, door status, cooling status, energy,
sensor status. Configurable per-installation and per-product thresholds. History charts.

### FR-4 Water-Pump Monitoring
Solar generation, battery, flow rate, cumulative water volume, operating hours, pump/motor
status and temperature. Cumulative volume and operating hours are derived from flow and
elapsed operating time, never random.

### FR-5 IoT Simulation Engine
Separate, controllable Node.js engine (background worker, plus standalone runner) generating
timestamped readings for all sensors, with scenarios: normal, high temperature, low battery,
door open, cooling failure, pump failure, low flow, motor overheat, low solar, sensor failure.
Readings are labelled `SIMULATED` and persisted in MongoDB.

### FR-6 MQTT / Hardware Integration
Publisher and subscriber using MQTT.js and Mosquitto-compatible topics (`sunphora/{id}/sensors/*`).
Payload validation, timestamp checks, offline marking. Optional at runtime; simulator works
without a broker.

### FR-7 Fault Detection & Alerts
Configurable rule-based engine for both asset types. Severity warning/critical, open →
acknowledged → resolved lifecycle, dedupe per continuous fault, escalation, configurable
duration suppression, automatic maintenance request for critical rules.

### FR-8 Equipment Health Scoring
0–100 indicative score from sensor availability, battery condition, alert burden,
maintenance hygiene, and operating conditions; factor breakdown, category, trend.

### FR-9 Maintenance Management
Requests (manual/alert/preventive), assignment, priority, due dates, diagnosis, activities,
component replacements, expenses, state machine enforced, cancellation with reason,
timeline, history. Statuses: OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED (+ CANCELLED).

### FR-10 Preventive Maintenance
Date-based (cold storage) and operating-hour-based (pumps) schedules with configurable
intervals, remaining hours/days, overdue detection and automatic request creation.

### FR-11 Financing
Plans, eligibility checks, applications with document metadata, review/approval/rejection,
subsidy records, amortised repayment schedules (integer paise arithmetic), payment recording,
outstanding balances, financial reports. Clearly simulated/manual records only.

### FR-12 Notifications
In-app, per-user, categorized/severitised, read/unread, mark-all-read, deep links.

### FR-13 Analytics & Reporting
Role-scoped KPIs computed from MongoDB, trends, distributions, maintenance and financial
analytics, date/location/installation filters, CSV and PDF exports.

### FR-14 Geographic Monitoring
Leaflet + OpenStreetMap markers by operational status, filters, list-view fallback, links.

### FR-15 Audit Logging
User, action, entity, timestamp, change summary, IP. Never logs passwords or tokens.

## 5. Non-Functional Requirements

- **Security:** bcrypt hashing, JWT (short-lived access + rotating refresh), HTTP-only
  cookies, Helmet, CORS allow-list, rate limiting, Zod validation, NoSQL-injection guards,
  origin (CSRF) checks on state-changing requests, least-privilege RBAC + ownership checks.
- **Performance:** indexed time-series queries, pagination, avoid unbounded embedded arrays,
  reading aggregation via MongoDB, background simulation decoupled from HTTP requests.
- **Reliability:** centralized error handling, graceful MQTT degradation, deterministic
  simulator seeds, idempotent critical operations.
- **Usability:** light enterprise theme, responsive sidebar/drawer, loading/empty/error states,
  reduced-motion support, WCAG-minded contrast.
- **Portability:** local MongoDB + local Node processes; no mandatory paid services.
- **Observability:** audit log + structured server logging + health endpoint.

## 6. Constraints

- Mandatory stack: Next.js (App Router) + TypeScript + Tailwind; Node.js + Express + TypeScript;
  MongoDB + Mongoose; MQTT ecosystem; ₹0 mandatory spend.
- MongoDB transactions require a replica set; standalone local deployments use documented
  compensated/idempotent writes instead.
- Simulation data must never be presented as physical sensor data.

## 7. Acceptance Criteria

All five roles operational; secure auth; infrastructure CRUD; monitoring with live and
historical Mongo-backed data; fault detection with dedupe; health scores; end-to-end
maintenance and financing; notifications; analytics from real records; map; CSV/PDF export;
responsive professional UI; automated tests executed; complete documentation.
