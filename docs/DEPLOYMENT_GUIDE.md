# Sunphora Deployment Guide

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

Cookie-based authentication requires the browser to see the API as same-site. The frontend therefore proxies `/api/v1/*`, `/api/docs*` and `/socket.io/*` to the Express API with Next.js rewrites:

```
Browser -> https://<vercel-app>.vercel.app/api/v1/*   -> Render API
Browser -> https://<vercel-app>.vercel.app/socket.io/* -> Render API
Browser -> https://<vercel-app>.vercel.app/*           -> Next.js UI
```

This keeps auth cookies first-party on the Vercel domain even though the API is hosted on Render. Do not point the browser directly at the Render domain; that would require cross-site cookie changes.

## 2. Environment variables

Backend production values (Render):

```text
NODE_ENV=production
PORT=4000
FRONTEND_ORIGIN=https://<your-vercel-app>.vercel.app
FRONTEND_ORIGIN_SUFFIXES=.vercel.app
MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>/sunphora?retryWrites=true&w=majority
JWT_ACCESS_SECRET=<48-byte hex>
JWT_REFRESH_SECRET=<48-byte hex>
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL_DAYS=7
COOKIE_SECURE=true
COOKIE_DOMAIN=
SEED_DEMO=true
SIM_ENABLED=true
SIM_INTERVAL_MS=15000
SIM_SERVICE_KEY=<48-byte hex>
MQTT_ENABLED=false
RATE_LIMIT_MAX=600
AUTH_RATE_LIMIT_MAX=30
```

Frontend production values (Vercel):

```text
SUNPHORA_API_ORIGIN=https://<your-render-service>.onrender.com
NEXT_PUBLIC_SOCKET_URL=https://<your-vercel-app>.vercel.app
```

`COOKIE_DOMAIN` must be empty in the Vercel + Render split deployment. The cookie is set through the Vercel origin by the rewrite, so it belongs to the Vercel domain.

Never commit these files.

## 3. MongoDB Atlas

1. Create a free M0 cluster.
2. Create a database user with a strong password.
3. Allow your API host's outbound IPs. For demos, a temporary `0.0.0.0/0` rule is possible but not recommended long-term.
4. Copy the SRV connection string and append the database name, for example `/sunphora`.
5. Run the seed once from a trusted machine:

```powershell
cd backend
$env:MONGODB_URI="mongodb+srv://..."
$env:NODE_ENV="development"
npm run seed
```

Do not run `seed:fresh` against production data.

## 4. API on Render (free web service)

The repo includes `render.yaml` as a Render Blueprint:

1. In Render, choose **New + → Blueprint** and select the GitHub repository.
2. Fill in `MONGODB_URI` and `FRONTEND_ORIGIN` when prompted.
3. Render will create the API service with `rootDir: backend`, `npm install --include=dev && npm run build`, `npm start` and health check `/api/v1/health`. The `--include=dev` flag is required because `tsc` and the seed script use dev dependencies.
4. With `SEED_DEMO=true`, the API detects an empty user collection on first boot and seeds the demo data automatically. You can also open **Shell** and run `npm run seed` explicitly (or seed from a trusted local machine using the Atlas URI). If the service was created manually instead, set the same root directory, build command, start command and environment variables.

Free instances sleep after inactivity. The simulator and background jobs pause while the instance sleeps. That is acceptable for a demo, but note that sensor silence alerts can appear after wake-up until telemetry resumes.

## 5. Frontend on Vercel

The repo includes `frontend/vercel.json`:

1. In Vercel, choose **Add New → Project** and import the GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Framework: Next.js. Build command: `npm run build`.
4. Add the frontend environment variables listed above. `SUNPHORA_API_ORIGIN` must point at the Render service and must be present when Vercel builds, because `next.config.ts` reads it to create the proxy rewrites.
5. Deploy, then set `FRONTEND_ORIGIN` on Render to the final Vercel URL and redeploy the API if it changed.

The frontend rewrites `/api/v1/:path*`, `/api/docs` and `/socket.io/:path*` to `SUNPHORA_API_ORIGIN`, so the browser keeps talking only to the Vercel domain. Do not set `NEXT_PUBLIC_SOCKET_URL` to the Render domain in this topology.

Build locally first to catch type and lint failures:

```powershell
cd frontend
npm run lint
npm run build
```

## 6. Reverse proxy option (recommended)

Use Caddy or Nginx on a small VPS:

```caddy
sunphora.example.com {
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
- [ ] `SEED_DEMO=false` in real production; keep it `true` only for demo deployments that need automatic first-boot seeding.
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
mongodump --uri="mongodb+srv://..." --out="backups/sunphora-$(Get-Date -Format yyyyMMdd)"
```

### Restore

```powershell
mongorestore --uri="mongodb+srv://..." "backups/sunphora-20260101"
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
