# Sunphora Project Overview

## 1. Problem

Small and mid-sized agricultural operations increasingly depend on solar-powered cold storage and irrigation pumps. These systems fail silently: a compressor trips, a battery drains, a pump runs dry, or a sensor stops reporting. Farmers lose produce and water, owners lose equipment life, technicians work without history, and financing decisions lack operational evidence.

Sunphora addresses this with an integrated operations platform that combines live telemetry, rule-based fault detection, maintenance workflows, preventive service planning, analytics, and subsidy-aware financing.

## 2. Product goals

- Give every stakeholder a role-appropriate, trustworthy view of equipment health.
- Detect abnormal conditions quickly and turn them into actionable maintenance work.
- Replace ad-hoc repairs with planned preventive servicing.
- Provide transparent, auditable financing and repayment tracking.
- Demonstrate an end-to-end IoT workflow at zero mandatory operating cost.
- Keep the codebase understandable, documented and testable.

## 3. Roles

| Role | Primary capabilities |
| --- | --- |
| Super Administrator | Full system access, user management, settings, fault rules, audit log, simulation control, system health |
| Infrastructure Owner | Register and manage installations, assign farmers, monitor, raise and assign maintenance, view reports |
| Farmer | View assigned installations, raise maintenance requests, apply for financing, track repayments, view alerts |
| Technician | View assigned tasks, progress work, record diagnosis, activities, parts and costs |
| Finance Officer | Manage financing plans, review applications, approve/reject, record payments, review subsidies and finance analytics |

Access is enforced in three layers: route authorization by role, service-level ownership checks, and database query scoping.

## 4. Modules

1. **Authentication and users** - registration, login, refresh, profile, password change, user administration.
2. **Installations** - cold storage and water pump registration, sensors, statuses, location directory.
3. **Sensors and telemetry** - provisioning, latest values, historical readings, hourly/daily aggregation, ingestion.
4. **Monitoring and dashboards** - live status, health scores, key metrics, recent activity.
5. **Fault detection and alerts** - rule engine, debouncing, auto-resolution, escalation, acknowledgement.
6. **Maintenance** - requests, assignment, lifecycle, service records, costs, preventive schedules.
7. **Preventive maintenance** - date and operating-hour schedules with automatic work order creation.
8. **Analytics** - energy, water, maintenance and finance analytics over selectable time ranges.
9. **Reports** - CSV exports and PDF installation reports.
10. **Financing and subsidies** - plans, applications, review workflow, amortisation schedules, payments, subsidy tracking.
11. **Notifications** - in-app notifications by category, mark read, unread counts.
12. **Simulation** - stateful physical model, scenario injection, standalone simulator.
13. **IoT integration** - MQTT ingestion and HTTP ingestion with a service key.
14. **Administration** - settings, fault rule tuning, audit logs, system status.
15. **Developer experience** - OpenAPI docs, seed data, integration tests, structured documentation.

## 5. Key workflows

### Fault to repair

1. A reading exceeds a threshold.
2. The rule engine confirms the condition for the configured duration.
3. An alert is created and notifications are sent.
4. Critical rules can auto-create a maintenance request.
5. The installation status becomes `CRITICAL` or `WARNING`.
6. An owner assigns a technician.
7. The technician starts work, records the diagnosis and parts, then resolves the request.
8. The linked alert is resolved, the installation recovers, and the service record is retained.

### Preventive service

1. Each installation receives a service schedule (date-based for cold storage, operating-hours-based for pumps).
2. A background job checks schedules every 10 minutes.
3. Due schedules generate maintenance requests with the `PREVENTIVE` source.
4. Closing the request advances the next due date or due operating hours.

### Subsidy-backed financing

1. A farmer applies against an active plan for their installation.
2. The application starts in `SUBMITTED` and is visible to finance officers.
3. A finance officer moves it to `UNDER_REVIEW`, then approves or rejects it.
4. Approval computes the subsidy, principal, amortisation schedule and outstanding balance.
5. Payments are allocated to instalments and reduce the outstanding balance.
6. Rejections require a reason and notify the farmer.

## 6. Architecture at a glance

- Next.js frontend talks to the Express API under `/api/v1`.
- Authentication uses HttpOnly cookies with a short-lived access token and a long-lived refresh token.
- Socket.IO broadcasts readings, alerts, status changes and maintenance updates to scoped rooms.
- MongoDB stores users, installations, sensors, a time-series readings collection, alerts, maintenance, service records, financing and audit data.
- MQTT (optional) or the in-process simulator feeds telemetry into the same ingestion service used by hardware.
- Background jobs handle sensor silence, preventive scheduling and alert escalation.

See [ARCHITECTURE.md](ARCHITECTURE.md) for details.

## 7. Data principles

- Money is stored as integer paise. No floating-point currency.
- Times are stored as UTC `Date` values and rendered in IST by the UI.
- All telemetry rows carry a source (`SIMULATED` or `HARDWARE`) and a simulated flag where relevant.
- State machines guard maintenance and loan transitions.
- Audit entries are written for significant actions.

## 8. Demo data

The seed creates:

- 10 users across all five roles with multiple owners, farmers and technicians.
- 8 installations: 4 cold storage rooms and 4 solar pumps across Maharashtra, Haryana, Punjab, Andhra Pradesh and Kerala.
- 48 provisioned sensors and about 30 days of 30-minute telemetry.
- Alerts in open, acknowledged and resolved states.
- Maintenance requests across the full lifecycle with records.
- Three financing plans, approved/submitted/rejected applications, schedules, a payment and subsidies.
- Service schedules, equipment health assessments, settings, fault rules, notifications and simulation history.

## 9. Zero-cost posture

- Local MongoDB for development.
- MongoDB Atlas free tier, Render/Fly free web services and Vercel hobby hosting for a public demo.
- MQTT via a local Mosquitto broker or free public brokers for hardware demos.
- The simulator removes the need for physical hardware.

## 10. Current status

Backend, seed, simulator, API documentation and integration tests are implemented and passing type checks and tests. The frontend is the remaining major deliverable. See [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md) for the live tracker.
