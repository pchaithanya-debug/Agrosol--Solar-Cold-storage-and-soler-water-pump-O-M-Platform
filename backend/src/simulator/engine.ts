import { InstallationModel, type Installation } from '../models/Installation';
import { env } from '../config/env';
import { ingestionService, type IncomingReading } from '../services/ingestionService';
import { mqttService } from '../services/mqttService';
import { faultEngine } from '../services/faultEngine';
import { preventiveService } from '../services/preventiveService';
import { emitToRoom } from '../services/realtime';
import { SENSOR_UNITS, type SensorType, type SimulationScenario } from '../constants';

interface SimState {
  temperature: number;
  humidity: number;
  battery: number;
  solar: number;
  door: 0 | 1;
  cooling: 0 | 1;
  flow: number;
  motorTemp: number;
  pumpStatus: 0 | 1;
  energyKwh: number;
  lastTickAt: number;
}

const states = new Map<string, SimState>();

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function localHour(now: Date): number {
  const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  return ((utcMinutes + 330) % 1440) / 60;
}

function daylightFactor(now: Date): number {
  const hour = localHour(now);
  if (hour < 6 || hour > 18.5) return 0;
  return Math.max(0, Math.sin(((hour - 6) / 12.5) * Math.PI));
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function initialState(installation: Installation): SimState {
  const thresholds = installation.thresholds ?? {};
  if (installation.type === 'COLD_STORAGE') {
    const mid = ((thresholds.minTemperature ?? 2) + (thresholds.maxTemperature ?? 8)) / 2;
    return {
      temperature: mid,
      humidity: 68,
      battery: 82,
      solar: 0,
      door: 0,
      cooling: 1,
      flow: 0,
      motorTemp: 0,
      pumpStatus: 0,
      energyKwh: 0,
      lastTickAt: Date.now(),
    };
  }
  return {
    temperature: 0,
    humidity: 0,
    battery: 78,
    solar: 0,
    door: 0,
    cooling: 0,
    flow: 0,
    motorTemp: 34,
    pumpStatus: 0,
    energyKwh: 0,
    lastTickAt: Date.now(),
  };
}

function reading(sensorType: SensorType, value: number, at: Date, scenario: SimulationScenario): IncomingReading {
  return {
    sensorType,
    value: round(value, sensorType === 'SOLAR_POWER' ? 0 : 2),
    unit: SENSOR_UNITS[sensorType],
    recordedAt: at,
    meta: { scenario },
  };
}

function generate(installation: Installation, state: SimState, now: Date): IncomingReading[] {
  const scenario = (installation.simulation?.scenario ?? 'NORMAL') as SimulationScenario;
  if (scenario === 'SENSOR_FAILURE') {
    state.lastTickAt = now.getTime();
    return [];
  }

  const dtSeconds = clamp((now.getTime() - state.lastTickAt) / 1000, 1, 300);
  state.lastTickAt = now.getTime();
  const dtMinutes = dtSeconds / 60;

  const thresholds = installation.thresholds ?? {};
  const capacity = installation.capacityKwp ?? (installation.type === 'COLD_STORAGE' ? 5 : 3);
  const dayFactor = daylightFactor(now);
  const cloudFactor = randomBetween(0.72, 0.98);
  let solar = capacity * 1000 * dayFactor * cloudFactor;
  if (scenario === 'LOW_SOLAR') solar *= 0.12;

  const setpoint =
    installation.type === 'COLD_STORAGE'
      ? ((thresholds.minTemperature ?? 2) + (thresholds.maxTemperature ?? 8)) / 2
      : 0;

  const readings: IncomingReading[] = [];

  if (installation.type === 'COLD_STORAGE') {
    const coolingLoad = state.cooling ? 1350 : 120;
    const net = solar - coolingLoad;
    state.battery = clamp(state.battery + (net / (capacity * 1000)) * 22 * dtMinutes, 3, 100);
    if (scenario === 'LOW_BATTERY') state.battery = clamp(state.battery - 0.9 * dtMinutes, 6, 100);

    let targetHumidity = 68;
    if (scenario === 'DOOR_OPEN') {
      state.door = 1;
      state.cooling = 1;
      state.temperature += 0.28 * dtMinutes;
      targetHumidity = 88;
    } else if (scenario === 'COOLING_FAILURE') {
      state.door = 0;
      state.cooling = 0;
      state.temperature += 0.32 * dtMinutes;
      targetHumidity = 78;
    } else if (scenario === 'HIGH_TEMPERATURE') {
      state.door = 0;
      state.cooling = 1;
      state.temperature += 0.42 * dtMinutes;
      targetHumidity = 74;
    } else {
      state.door = 0;
      state.cooling = state.battery > 8 ? 1 : 0;
      if (state.cooling) {
        state.temperature += (setpoint - state.temperature) * 0.06 * dtMinutes;
      } else {
        state.temperature += 0.18 * dtMinutes;
      }
      state.temperature += randomBetween(-0.04, 0.04) * dtMinutes;
    }
    state.temperature = clamp(state.temperature, -8, 32);
    state.humidity += (targetHumidity - state.humidity) * 0.05 * dtMinutes + randomBetween(-0.15, 0.15);
    state.humidity = clamp(state.humidity, 20, 98);
    state.solar = solar;

    readings.push(
      reading('TEMPERATURE', state.temperature, now, scenario),
      reading('HUMIDITY', state.humidity, now, scenario),
      reading('SOLAR_POWER', solar, now, scenario),
      reading('BATTERY', state.battery, now, scenario),
      reading('DOOR', state.door, now, scenario),
      reading('COOLING', state.cooling, now, scenario),
    );
    return readings;
  }

  const ratedFlow = installation.waterPump?.ratedFlowLpm ?? 60;
  const pumpLoad = state.pumpStatus ? 1500 : 40;
  const net = solar - pumpLoad;
  state.battery = clamp(state.battery + (net / (capacity * 1000)) * 22 * dtMinutes, 3, 100);
  if (scenario === 'LOW_BATTERY') state.battery = clamp(state.battery - 0.9 * dtMinutes, 5, 100);

  const hour = localHour(now);
  const canRun = (solar > 60 || state.battery > 25) && hour >= 6 && hour <= 19;

  if (scenario === 'PUMP_FAILURE') {
    state.pumpStatus = 0;
    state.flow = 0;
    state.motorTemp += (34 - state.motorTemp) * 0.08 * dtMinutes;
  } else if (scenario === 'LOW_FLOW') {
    state.pumpStatus = canRun ? 1 : 0;
    state.flow = state.pumpStatus ? ratedFlow * 0.2 : 0;
    state.motorTemp += ((state.pumpStatus ? 58 : 36) - state.motorTemp) * 0.1 * dtMinutes;
  } else if (scenario === 'MOTOR_OVERHEAT') {
    state.pumpStatus = 1;
    state.flow = ratedFlow * randomBetween(0.85, 1);
    state.motorTemp = clamp(state.motorTemp + 2.2 * dtMinutes, 30, 118);
  } else {
    state.pumpStatus = canRun ? 1 : 0;
    state.flow = state.pumpStatus ? ratedFlow * randomBetween(0.88, 1.04) : 0;
    const targetMotor = state.pumpStatus ? 56 + Math.random() * 8 : 35;
    state.motorTemp += (targetMotor - state.motorTemp) * 0.12 * dtMinutes;
    state.motorTemp = clamp(state.motorTemp, 25, 95);
  }

  if (solar < 0) solar = 0;
  state.solar = solar;
  state.energyKwh += (solar * dtSeconds) / 3_600_000;

  readings.push(
    reading('SOLAR_POWER', solar, now, scenario),
    reading('BATTERY', state.battery, now, scenario),
    reading('FLOW', state.flow, now, scenario),
    reading('MOTOR_TEMP', state.motorTemp, now, scenario),
    reading('PUMP_STATUS', state.pumpStatus, now, scenario),
    reading('ENERGY', state.energyKwh, now, scenario),
  );
  return readings;
}

class SimulatorEngine {
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private busy = false;
  private lastTickAt: Date | null = null;
  private intervalMs: number = env.simIntervalMs;

  isRunning(): boolean {
    return this.running;
  }

  status() {
    return {
      running: this.running,
      intervalMs: this.intervalMs,
      mqttEnabled: env.mqttEnabled,
      mqttConnected: mqttService.isConnected(),
      lastTickAt: this.lastTickAt,
      installationsInState: states.size,
    };
  }

  start(intervalMs?: number): void {
    if (this.running) return;
    this.intervalMs = intervalMs ?? env.simIntervalMs;
    this.running = true;
    this.timer = setInterval(() => {
      this.tickAll().catch((error) => console.error('[simulator] tick failed', error));
    }, Math.max(3000, this.intervalMs));
    this.timer.unref?.();
    console.log(`[simulator] started (interval ${this.intervalMs}ms)`);
    emitToRoom('role:SUPER_ADMIN', 'simulation:status', this.status());
    void this.tickAll();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.running = false;
    console.log('[simulator] stopped');
    emitToRoom('role:SUPER_ADMIN', 'simulation:status', this.status());
  }

  async tickAll(force = false): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const now = new Date();
      const installations = await InstallationModel.find({ active: true, 'simulation.enabled': true }).limit(200);
      for (const installation of installations) {
        const id = String(installation._id);
        const state = states.get(id) ?? initialState(installation);
        const configuredInterval = installation.simulation?.intervalMs ?? this.intervalMs;
        if (!force && now.getTime() - state.lastTickAt < configuredInterval - 500) {
          continue;
        }
        states.set(id, state);
        const readings = generate(installation, state, now);
        if (readings.length > 0) {
          try {
            if (env.mqttEnabled && mqttService.isConnected()) {
              mqttService.publishReadings(id, readings);
            } else {
              await ingestionService.ingest(id, readings, {
                source: 'SIMULATED',
                scenario: installation.simulation?.scenario,
              });
            }
          } catch (error) {
            console.error(`[simulator] ingestion failed for ${installation.code}`, error);
          }
        }
        await faultEngine.evaluateSensorSilence(id).catch(() => undefined);
      }
      this.lastTickAt = now;
      await preventiveService.run().catch(() => undefined);
      await faultEngine.escalateStaleAlerts().catch(() => undefined);
    } finally {
      this.busy = false;
    }
  }

  async tickInstallation(installationId: string): Promise<{ readings: number }> {
    const installation = await InstallationModel.findById(installationId);
    if (!installation) return { readings: 0 };
    const id = String(installation._id);
    const state = states.get(id) ?? initialState(installation);
    states.set(id, state);
    const readings = generate(installation, state, new Date());
    if (readings.length === 0) return { readings: 0 };
    await ingestionService.ingest(id, readings, { source: 'SIMULATED', scenario: installation.simulation?.scenario });
    return { readings: readings.length };
  }

  resetState(installationId?: string): void {
    if (installationId) states.delete(installationId);
    else states.clear();
  }
}

export const simulatorEngine = new SimulatorEngine();
