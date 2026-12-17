# Sunphora

Sunphora is a full-stack, zero-mandatory-cost SaaS platform for managing solar-powered agricultural cold storage and irrigation pumps. It gives owners, farmers, technicians, finance officers and administrators a single place to monitor equipment, respond to faults, schedule maintenance, and manage subsidy-backed financing.

All telemetry in the demo environment is simulated.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Node.js + Express + TypeScript
- MongoDB + Mongoose
- MQTT (MQTT.js) with an optional Mosquitto broker
- Socket.IO for live updates
- Vitest + Supertest, React Testing Library, Playwright

## Monorepo layout

```
backend/    Express API, models, services, seed, simulator, tests
frontend/   Next.js application
docs/       Product, architecture, database and operations documentation
scripts/    Operational helper scripts
```

## Quick start

Prerequisites: Node.js 20+, MongoDB 6+ running on `mongodb://127.0.0.1:27017`.

```powershell
# API
cd backend
npm install
Copy-Item .env.example .env   # then set real secrets
npm run seed:fresh
npm run dev                   # http://localhost:4000

# Web app (second terminal)
cd frontend
npm install
npm run dev                   # http://localhost:3000
```

On Windows PowerShell, use `npm.cmd` if script execution policy blocks `npm.ps1`.

## Demo accounts

Password for every seeded account: `Sunphora@2026`

| Role | Email |
| --- | --- |
| Super Administrator | admin@sunphora.test |
| Finance Officer | finance@sunphora.test |
| Infrastructure Owner | owner@sunphora.test |
| Infrastructure Owner | owner2@sunphora.test |
| Farmer | farmer@sunphora.test |
| Farmer | farmer2@sunphora.test |
| Farmer | farmer3@sunphora.test |
| Technician | tech@sunphora.test |
| Technician | tech2@sunphora.test |
| Technician | tech3@sunphora.test |

## Scripts

Backend:

- `npm run dev` - API with hot reload
- `npm run build` / `npm start` - production build and run
- `npm run seed` - replace demo data
- `npm run seed:fresh` - drop the database, then seed
- `npm run sim` - standalone telemetry simulator
- `npm run typecheck` - TypeScript check
- `npm test` - backend integration tests

Frontend:

- `npm run dev` - development server
- `npm run build` / `npm start` - production build and run
- `npm run lint` - ESLint
- `npm run typecheck` - TypeScript check
- `npm test` - component tests
- `npm run test:e2e` - Playwright end-to-end tests

## Documentation

- [Product overview](docs/PROJECT_OVERVIEW.md)
- [System requirements](docs/SRS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database schema](docs/DATABASE_SCHEMA.md)
- [API reference](docs/API_DOCUMENTATION.md)
- [Setup guide](docs/SETUP_GUIDE.md)
- [Development guide](docs/DEVELOPMENT_GUIDE.md)
- [Testing guide](docs/TESTING_GUIDE.md)
- [Deployment guide](docs/DEPLOYMENT_GUIDE.md)
- [IoT integration](docs/IOT_INTEGRATION_GUIDE.md)
- [User guide](docs/USER_GUIDE.md)
- [Progress tracker](docs/DEVELOPMENT_PROGRESS.md)

Interactive API documentation is served at `http://localhost:4000/api/docs` while the backend runs.

## Security notes

- Access and refresh tokens are stored in HttpOnly, SameSite=Lax cookies. The frontend never stores tokens in `localStorage`.
- Money is stored as integer paise and formatted as INR at the edge.
- Never commit `.env` files or production secrets.
- The API refuses to drop the database during `seed:fresh` in production.
- All simulated readings are labelled `SIMULATED` / `simulated: true`.

## License

Internal demonstration project. Add a license before public distribution.
