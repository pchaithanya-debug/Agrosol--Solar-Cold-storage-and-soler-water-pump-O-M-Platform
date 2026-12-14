# AgroSol Deployment Guide

The platform is designed to run on free or low-cost tiers. This guide covers a practical public demo deployment and a small production deployment.

## 1. Topology

```
Browser
  |
  v
Next.js frontend (Vercel or Node host)
  |
  v
Express API (Render, Fly.io, Railway, or a VPS)
  |
  +--> MongoDB Atlas
  +--> MQTT broker (optional)
```

Cookie-based authentication requires the frontend and API to be same-site, or the browser must be configured for cross-site cookies. The simplest deployments use a reverse proxy so both are served from one domain:

```
https://agrosol.example.com/       -> Next.js
https://agrosol.example.com/api/*  -> Express
```

If you host them on separate domains, set `COOKIE_SECURE=true`, `SameSite=None` cookie settings, and add both origins to `FRONTEND_ORIGIN`. The current backend sets `SameSite=Lax`; same-domain deployment is recommended.

## 2. Environment variables

Backend production values:

```text
NODE_ENV=production
PORT=4000
FRONTEND_ORIGIN=https://agrosol.example.com
MONGODB_URI=mongodb+srv://...
JWT_ACCESS_SECRET=<48-byte hex>
JWT_REFRESH_SECRET=<48-byte hex>
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL_DAYS=7
COOKIE_SECURE=true
COOKIE_DOMAIN=agrosol.example.com
SEED_DEMO=false
SIM_ENABLED=true
SIM_INTERVAL_MS=15000
SIM_SERVICE_KEY=<48-byte hex>
MQTT_ENABLED=false
MQTT_URL=
MQTT_TOPIC_PREFIX=agrosol
RATE_LIMIT_MAX=600
AUTH_RATE_LIMIT_MAX=30
```

Frontend production values:

```text
NEXT_PUBLIC_API_BASE_URL=/api/v1
NEXT_PUBLIC_SOCKET_URL=https://agrosol.example.com
```

Never commit these files.

## 3. MongoDB Atlas

1. Create a free M0 cluster.
2. Create a database user with a strong password.
3. Allow your API host's outbound IPs. For demos, a temporary `0.0.0.0/0` rule is possible but not recommended long-term.
4. Copy the SRV connection string and append the database name, for example `/agrosol`.
5. Run the seed once from a trusted machine:

```powershell
cd backend
$env:MONGODB_URI="mongodb+srv://..."
$env:NODE_ENV="development"
npm run seed
```

Do not run `seed:fresh` against production data.

## 4. API on Render (free web service)

1. Create a new Web Service from the repository.
2. Root directory: `backend`.
3. Build command: `npm ci && npm run build`.
4. Start command: `npm start`.
5. Add the environment variables above.
6. Health check path: `/api/v1/health`.

Free instances sleep after inactivity. The simulator and background jobs pause while the instance sleeps. That is acceptable for a demo, but note that sensor silence alerts can appear after wake-up until telemetry resumes.

## 5. Frontend on Vercel

1. Import the repository.
2. Root directory: `frontend`.
3. Framework: Next.js.
4. Add the frontend environment variables.
5. Configure a rewrite from `/api/v1/:path*` to the API origin if the frontend and API are on different domains, or keep a same-domain reverse proxy.

Build locally first to catch type and lint failures:

```powershell
cd frontend
npm run lint
npm run build
```

## 6. Reverse proxy option (recommended)

Use Caddy or Nginx on a small VPS:

```caddy
agrosol.example.com {
  handle /api/* {
    reverse_proxy 127.0.0.1:4000
  }
  handle /socket.io/* {
    reverse_proxy 127.0.0.1:4000
  }
  handle {
    reverse_proxy 127.0.0.1:3000
  }
}
```

This keeps cookies first-party and avoids CORS complexity. Socket.IO needs WebSocket upgrade headers, which Caddy handles automatically.

## 7. MQTT broker

Options:

- Local Mosquitto on the API host.
- A managed free MQTT tier.
- Keep MQTT disabled and use HTTP ingestion or the simulator.

If exposed publicly, always require a username and password or client certificates, and restrict topics per device.

## 8. Security checklist

- [ ] Strong, unique JWT secrets and `SIM_SERVICE_KEY`.
- [ ] `COOKIE_SECURE=true` behind HTTPS.
- [ ] `COOKIE_DOMAIN` set to the shared parent domain when applicable.
- [ ] `FRONTEND_ORIGIN` restricted to real origins.
- [ ] `SEED_DEMO=false` in production.
- [ ] MongoDB network access restricted.
- [ ] Reverse proxy limits request body size.
- [ ] TLS certificates valid and auto-renewed.
- [ ] Rate limits appropriate for expected traffic.
- [ ] Audit logs reviewed.
- [ ] Demo accounts either removed or given unique passwords.
- [ ] Backups enabled for the production database.

## 9. Operational tasks

### Backup

Atlas M0 does not include automated backups. Schedule `mongodump` from a trusted host:

```powershell
mongodump --uri="mongodb+srv://..." --out="backups/agrosol-$(Get-Date -Format yyyyMMdd)"
```

### Restore

```powershell
mongorestore --uri="mongodb+srv://..." "backups/agrosol-20260101"
```

### Logs

The API logs startup, database connection, MQTT state and unhandled errors. In production, collect stdout through the platform's log viewer. Avoid logging secrets or full request bodies containing credentials.

### Scaling notes

- The simulator should run as a single instance. Do not run multiple API replicas with `SIM_ENABLED=true`.
- Background jobs are not distributed. For multiple API replicas, move jobs to a single worker or add a distributed lock.
- Socket.IO needs sticky sessions or a Redis adapter for multiple replicas.

## 10. Rollback

1. Redeploy the previous build.
2. If a migration changed data, restore from the most recent backup.
3. Invalidate sessions by rotating the JWT secrets if compromise is suspected.

## 11. Free-tier constraints

| Service | Constraint | Mitigation |
| --- | --- | --- |
| Render free | Sleeps when idle | Accept for demo; use a cron ping for presentations |
| Atlas M0 | 512 MB storage, no backups | Cap telemetry retention, export backups |
| Vercel hobby | Non-commercial use | Use for demos and evaluation |
| Public MQTT brokers | Unreliable and public | Use authenticated private broker |

## 12. Post-deployment verification

1. Open the frontend and sign in.
2. Confirm `/api/v1/health` is reachable through the same origin.
3. Check that cookies are set with `Secure` and `HttpOnly`.
4. Trigger a simulator tick and confirm live updates over Socket.IO.
5. Download a CSV and PDF report.
6. Confirm that role restrictions hold for each demo account.
