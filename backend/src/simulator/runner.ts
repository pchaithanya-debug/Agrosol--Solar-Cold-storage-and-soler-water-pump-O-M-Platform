/**
 * Standalone simulator runner.
 *
 * `npm run sim`
 *
 * Runs the same simulation engine as the API process but as a separate Node.js
 * process. Use this when the API is deployed on a platform that cannot run the
 * in-process scheduler, or when you want to isolate simulation load.
 *
 * By default the API process also runs the simulator when SIM_ENABLED=true.
 * Do not run both against the same database unless you want higher frequency
 * telemetry (the ingestion pipeline is idempotent per reading, but cumulative
 * flow integration uses elapsed time, so double-running will double-count).
 */
import { connectDB, disconnectDB } from '../config/db';
import { env } from '../config/env';
import { simulatorEngine } from './engine';

async function main() {
  await connectDB();
  console.log('[sim-runner] connected to MongoDB');
  simulatorEngine.start(env.simIntervalMs);
  console.log('[sim-runner] simulator running. Press Ctrl+C to stop.');

  const shutdown = async () => {
    console.log('[sim-runner] shutting down...');
    simulatorEngine.stop();
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error('[sim-runner] fatal error', error);
  process.exit(1);
});
