import http from 'http';
import { Server as SocketServer } from 'socket.io';
import { createApp } from './app';
import { connectDB, disconnectDB } from './config/db';
import { env } from './config/env';
import { verifyAccessToken } from './utils/tokens';
import { parseCookieHeader, ACCESS_COOKIE } from './utils/cookies';
import { UserModel } from './models/User';
import { InstallationModel } from './models/Installation';
import { MaintenanceRequestModel } from './models/MaintenanceRequest';
import { setRealtimeServer } from './services/realtime';
import { installationService } from './services/installationService';
import { faultEngine } from './services/faultEngine';
import { preventiveService } from './services/preventiveService';
import { mqttService } from './services/mqttService';
import { simulatorEngine } from './simulator/engine';
import { settingsService } from './services/settingsService';
import { runSeed } from './seed/seed';
import type { UserRole } from './constants';

async function joinInstallationRooms(socket: import('socket.io').Socket, user: { id: string; role: UserRole }) {
  if (user.role === 'SUPER_ADMIN' || user.role === 'FINANCE') return;
  let ids: unknown[] = [];
  if (user.role === 'OWNER') ids = await InstallationModel.find({ owner: user.id }).distinct('_id');
  else if (user.role === 'FARMER') ids = await InstallationModel.find({ farmer: user.id }).distinct('_id');
  else if (user.role === 'TECHNICIAN') ids = await MaintenanceRequestModel.find({ assignedTechnician: user.id }).distinct('installation');
  for (const id of ids) socket.join(`installation:${String(id)}`);
}

async function boot() {
  await connectDB();
  if (env.seedDemo && (await UserModel.countDocuments()) === 0) {
    console.log('[sunphora] empty database detected, seeding demo data...');
    await runSeed(false);
  }
  const app = createApp();
  const server = http.createServer(app);

  const io = new SocketServer(server, {
    cors: {
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (env.frontendOrigins.includes(origin)) return callback(null, true);
        try {
          const hostname = new URL(origin).hostname.toLowerCase();
          if (hostname === 'localhost' || hostname === '127.0.0.1') return callback(null, true);
          if (env.frontendOriginSuffixes.some((suffix) => hostname.endsWith(suffix.toLowerCase()))) {
            return callback(null, true);
          }
        } catch {
          return callback(null, false);
        }
        return callback(null, false);
      },
      credentials: true,
    },
    path: '/socket.io',
  });
  setRealtimeServer(io);

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookieHeader(socket.handshake.headers.cookie);
      const token = cookies[ACCESS_COOKIE] ?? (socket.handshake.auth?.token as string | undefined);
      if (!token) return next(new Error('UNAUTHORIZED'));
      const payload = verifyAccessToken(token);
      const user = await UserModel.findById(payload.sub).select('name email role active').lean();
      if (!user || !user.active) return next(new Error('UNAUTHORIZED'));
      socket.data.user = { id: String(user._id), name: user.name, email: user.email, role: user.role as UserRole };
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.data.user as { id: string; name: string; email: string; role: UserRole };
    socket.join(`user:${user.id}`);
    socket.join(`role:${user.role}`);
    await joinInstallationRooms(socket, user);

    socket.emit('socket:ready', { userId: user.id, role: user.role, at: new Date().toISOString() });

    socket.on('installation:join', async (installationId: string, ack?: (payload: unknown) => void) => {
      try {
        const installation = await installationService.assertRead(user, installationId);
        socket.join(`installation:${String(installation._id)}`);
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false, error: 'FORBIDDEN' });
      }
    });

    socket.on('installation:leave', (installationId: string) => {
      socket.leave(`installation:${installationId}`);
    });
  });

  if (env.mqttEnabled) await mqttService.init();

  const autoStart = await settingsService.get<boolean>('simulation.autoStart', env.simEnabled);
  if (env.simEnabled || autoStart) simulatorEngine.start(env.simIntervalMs);

  const silenceJob = setInterval(() => {
    InstallationModel.find({ active: true }).select('_id').limit(500).lean()
      .then((rows) => Promise.all(rows.map((row) => faultEngine.evaluateSensorSilence(String(row._id)))))
      .catch((error) => console.error('[silence-job] failed', error));
  }, 60_000);
  silenceJob.unref();

  const preventiveJob = setInterval(() => {
    preventiveService.run(true).catch((error) => console.error('[preventive-job] failed', error));
  }, 10 * 60_000);
  preventiveJob.unref();

  const escalationJob = setInterval(() => {
    faultEngine.escalateStaleAlerts().catch((error) => console.error('[escalation-job] failed', error));
  }, 5 * 60_000);
  escalationJob.unref();

  server.listen(env.port, () => {
    console.log(`[sunphora] API listening on http://localhost:${env.port}`);
    console.log(`[sunphora] Swagger docs at http://localhost:${env.port}/api/docs`);
    console.log(`[sunphora] environment=${env.nodeEnv} simulator=${simulatorEngine.isRunning() ? 'on' : 'off'} mqtt=${env.mqttEnabled ? 'on' : 'off'}`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[sunphora] received ${signal}, shutting down...`);
    clearInterval(silenceJob);
    clearInterval(preventiveJob);
    clearInterval(escalationJob);
    simulatorEngine.stop();
    await mqttService.close().catch(() => undefined);
    io.close();
    server.close();
    await disconnectDB();
    setTimeout(() => process.exit(0), 300);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => console.error('[sunphora] unhandled rejection', reason));
  process.on('uncaughtException', (error) => console.error('[sunphora] uncaught exception', error));
}

boot().catch((error) => {
  console.error('[sunphora] failed to start', error);
  process.exit(1);
});
