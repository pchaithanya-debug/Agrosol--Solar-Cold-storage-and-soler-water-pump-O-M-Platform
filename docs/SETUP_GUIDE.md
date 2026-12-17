# Sunphora Setup Guide

This guide takes a new developer from a clean machine to a running Sunphora stack with demo data.

## 1. Prerequisites

| Tool | Version | Notes |
| --- | --- | --- |
| Node.js | 20 LTS or newer | Node 22/24 tested |
| npm | 10+ | Comes with Node |
| MongoDB | 6+ | Community Server is sufficient |
| git | Any recent | Optional but recommended |
| PowerShell | 5.1+ | On Windows |

Optional:

- Mosquitto MQTT broker for hardware-style ingestion.
- MongoDB Compass or `mongosh` for inspecting data.
- A code editor with TypeScript support.

## 2. Install MongoDB

### Windows

1. Install MongoDB Community Server with the default Windows service option.
2. Confirm the service is running:

```powershell
Get-Service MongoDB
```

3. Confirm connectivity:

```powershell
mongosh "mongodb://127.0.0.1:27017"
```

If `mongosh` is not on your PATH, call it with its full path.

### macOS

```bash
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community
```

### Linux

Follow the official MongoDB package instructions for your distribution and enable the `mongod` service.

No replica set is required. Sunphora uses guarded state transitions and compensating writes instead of multi-document transactions.

## 3. Backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Generate two secrets:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Put one value in `JWT_ACCESS_SECRET` and the other in `JWT_REFRESH_SECRET`, and generate a third random value for `SIM_SERVICE_KEY`.

If PowerShell blocks `npm`, use `npm.cmd` for every command.

### Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | Runtime mode |
| `PORT` | `4000` | API port |
| `FRONTEND_ORIGIN` | `http://localhost:3000` | Allowed CORS origins, comma separated |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/sunphora` | Database connection |
| `JWT_ACCESS_SECRET` | required | Access token signing key |
| `JWT_REFRESH_SECRET` | required | Refresh token signing key |
| `ACCESS_TOKEN_TTL` | `15m` | Access token lifetime |
| `REFRESH_TOKEN_TTL_DAYS` | `7` | Refresh token lifetime |
| `COOKIE_SECURE` | `false` | Set `true` behind HTTPS |
| `COOKIE_DOMAIN` | empty | Optional cookie domain |
| `SEED_DEMO` | `true` | Allow demo seed |
| `SIM_ENABLED` | `true` | Start in-process simulator with the server |
| `SIM_INTERVAL_MS` | `15000` | Simulator tick interval |
| `SIM_SERVICE_KEY` | required | Shared key for HTTP telemetry ingestion |
| `MQTT_ENABLED` | `false` | Connect to an MQTT broker |
| `MQTT_URL` | `mqtt://127.0.0.1:1883` | Broker URL |
| `MQTT_USERNAME` / `MQTT_PASSWORD` | empty | Broker credentials |
| `MQTT_TOPIC_PREFIX` | `sunphora` | Topic namespace |
| `RATE_LIMIT_WINDOW_MS` | `900000` | General limiter window |
| `RATE_LIMIT_MAX` | `600` | General limiter max |
| `AUTH_RATE_LIMIT_MAX` | `30` | Login/register limiter max |

### Seed and run

```powershell
npm run seed:fresh
npm run dev
```

Check:

- `http://localhost:4000/api/v1/health`
- `http://localhost:4000/api/docs`

Demo password: `Sunphora@2026` for every seeded account. See the root README for the full list.

### Useful backend commands

```powershell
npm run typecheck   # TypeScript
npm test            # Vitest integration tests (uses sunphora_test)
npm run sim         # standalone simulator process
npm run build       # compile to dist/
npm start           # run compiled server
```

Do not run the in-process simulator and the standalone simulator against the same database at the same time; water totals and elapsed-time flow will be counted twice.

## 4. Frontend

```powershell
cd frontend
npm install
```

If npm reports peer dependency conflicts from the testing libraries, install with:

```powershell
npm install --legacy-peer-deps
```

Create `.env.local` if you need to override the API origin:

```text
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api/v1
NEXT_PUBLIC_SOCKET_URL=http://localhost:4000
```

Run:

```powershell
npm run dev
```

Open `http://localhost:3000` and sign in with a demo account.

The Next.js development server proxies `/api/v1/*` to `http://localhost:4000` so cookies remain first-party in local development.

## 5. MQTT (optional)

Install Mosquitto, start it, then set:

```text
MQTT_ENABLED=true
MQTT_URL=mqtt://127.0.0.1:1883
```

Sunphora subscribes to:

```text
sunphora/<installationCode>/sensors/<sensorType>
```

See [IOT_INTEGRATION_GUIDE.md](IOT_INTEGRATION_GUIDE.md) for payloads.

## 6. Troubleshooting

| Symptom | Fix |
| --- | --- |
| `npm.ps1 cannot be loaded` | Use `npm.cmd` or adjust the execution policy |
| `ECONNREFUSED 127.0.0.1:27017` | Start the MongoDB service |
| Login returns 401 for demo account | Re-run `npm run seed:fresh` |
| Cookies not set in the browser | Use `localhost` consistently, not mixed `127.0.0.1` and `localhost` |
| CORS origin rejected | Add the frontend origin to `FRONTEND_ORIGIN` |
| Duplicate telemetry totals | Stop either the in-process simulator or the standalone simulator |
| `seed:fresh` refused | Running with `NODE_ENV=production`; use `npm run seed` or a development database |

## 7. Resetting everything

```powershell
cd backend
npm run seed:fresh
```

This drops the development database, recreates indexes through model usage, and loads demo data. It never runs in production.
