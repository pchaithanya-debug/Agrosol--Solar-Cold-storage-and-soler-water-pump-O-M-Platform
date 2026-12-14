import { asyncHandler } from '../utils/asyncHandler';
import { requireUser } from '../middleware/auth';
import { sensorService } from '../services/sensorService';
import { ingestionService, type IncomingReading } from '../services/ingestionService';
import { installationService } from '../services/installationService';
import { simulationService } from '../services/simulationService';
import { env } from '../config/env';
import { AppError, unauthorized } from '../utils/AppError';
import { ok } from '../utils/response';

export const telemetryController = {
  sensors: asyncHandler(async (req, res) => {
    const installation = await installationService.assertRead(requireUser(req), req.params.id);
    const [sensors, latest] = await Promise.all([
      sensorService.list(String(installation._id)),
      sensorService.latestMap(String(installation._id)),
    ]);
    return ok(res, { sensors: sensors.map((s) => s.toJSON()), latest });
  }),

  history: asyncHandler(async (req, res) => {
    const installation = await installationService.assertRead(requireUser(req), req.params.id);
    const query = req.query as Record<string, string | undefined>;
    const rows = await sensorService.history(String(installation._id), {
      sensorType: query.sensorType,
      from: query.from,
      to: query.to,
      limit: query.limit ? Number(query.limit) : undefined,
      bucket: (query.bucket as 'raw' | 'hour' | 'day' | undefined) ?? 'raw',
    });
    return ok(res, rows);
  }),

  ingest: asyncHandler(async (req, res) => {
    const key = req.headers['x-service-key'];
    const authorized = key && env.simServiceKey && key === env.simServiceKey;
    const user = req.user;
    if (!authorized && !(user && ['SUPER_ADMIN', 'OWNER'].includes(user.role))) {
      throw unauthorized('A valid service key is required to ingest telemetry');
    }
    const { installationId, readings, source } = req.body as {
      installationId: string;
      readings: IncomingReading[];
      source?: 'SIMULATED' | 'HARDWARE';
    };
    if (!installationId || !Array.isArray(readings) || readings.length === 0) {
      throw new AppError(400, 'INVALID_PAYLOAD', 'installationId and a non-empty readings array are required');
    }
    if (readings.length > 500) throw new AppError(400, 'TOO_MANY_READINGS', 'At most 500 readings can be ingested per request');
    if (!authorized) {
      await installationService.assertRead(user as NonNullable<typeof user>, installationId);
    }
    const result = await ingestionService.ingest(String(installationId), readings, {
      source: source === 'HARDWARE' ? 'HARDWARE' : 'SIMULATED',
      scenario: req.body.scenario,
    });
    return ok(res, result);
  }),

  simulateTick: asyncHandler(async (req, res) => {
    return ok(res, await simulationService.tickInstallation(requireUser(req), req.params.id));
  }),
};
