import type { Request } from 'express';
import { InstallationModel } from '../models/Installation';
import { SimulationScenarioModel } from '../models/SimulationScenario';
import type { SimulationScenario } from '../constants';
import { AppError, forbidden } from '../utils/AppError';
import { auditService } from './auditService';
import { installationService, type Actor } from './installationService';
import { simulatorEngine } from '../simulator/engine';

export const SCENARIO_CATALOG: Array<{
  key: SimulationScenario;
  label: string;
  description: string;
  appliesTo: Array<'COLD_STORAGE' | 'WATER_PUMP'>;
}> = [
  { key: 'NORMAL', label: 'Normal operation', description: 'Realistic solar, battery and load behaviour with no faults.', appliesTo: ['COLD_STORAGE', 'WATER_PUMP'] },
  { key: 'HIGH_TEMPERATURE', label: 'High temperature', description: 'Cold storage temperature climbs above the configured maximum.', appliesTo: ['COLD_STORAGE'] },
  { key: 'LOW_BATTERY', label: 'Low battery', description: 'Battery charge drains toward the minimum safe threshold.', appliesTo: ['COLD_STORAGE', 'WATER_PUMP'] },
  { key: 'DOOR_OPEN', label: 'Door left open', description: 'Cold storage door stays open, raising temperature and humidity.', appliesTo: ['COLD_STORAGE'] },
  { key: 'COOLING_FAILURE', label: 'Cooling failure', description: 'Compressor stops while the door remains closed.', appliesTo: ['COLD_STORAGE'] },
  { key: 'PUMP_FAILURE', label: 'Pump failure', description: 'Pump stops delivering water despite solar availability.', appliesTo: ['WATER_PUMP'] },
  { key: 'LOW_FLOW', label: 'Low water flow', description: 'Pump runs but flow drops below the minimum threshold.', appliesTo: ['WATER_PUMP'] },
  { key: 'MOTOR_OVERHEAT', label: 'Motor overheat', description: 'Pump motor temperature rises toward the critical limit.', appliesTo: ['WATER_PUMP'] },
  { key: 'LOW_SOLAR', label: 'Low solar generation', description: 'Heavy cloud cover reduces solar output sharply.', appliesTo: ['COLD_STORAGE', 'WATER_PUMP'] },
  { key: 'SENSOR_FAILURE', label: 'Sensor communication failure', description: 'Telemetry stops arriving; offline detection should trigger.', appliesTo: ['COLD_STORAGE', 'WATER_PUMP'] },
];

export const simulationService = {
  catalog() {
    return SCENARIO_CATALOG;
  },

  async status(actor: Actor) {
    if (actor.role !== 'SUPER_ADMIN') throw forbidden('Only the super administrator can view simulator controls');
    const [enabledInstallations, scenarioCounts] = await Promise.all([
      InstallationModel.countDocuments({ active: true, 'simulation.enabled': true }),
      InstallationModel.aggregate([{ $match: { active: true } }, { $group: { _id: '$simulation.scenario', count: { $sum: 1 } } }]),
    ]);
    return {
      engine: simulatorEngine.status(),
      enabledInstallations,
      scenarios: Object.fromEntries(scenarioCounts.map((row) => [row._id, row.count])),
      catalog: SCENARIO_CATALOG,
    };
  },

  async control(actor: Actor, action: 'start' | 'stop' | 'tick', intervalMs?: number, req?: Request) {
    if (actor.role !== 'SUPER_ADMIN') throw forbidden('Only the super administrator can control the simulator');
    if (action === 'start') simulatorEngine.start(intervalMs);
    else if (action === 'stop') simulatorEngine.stop();
    else if (action === 'tick') await simulatorEngine.tickAll(true);
    else throw new AppError(400, 'INVALID_ACTION', 'Unsupported simulator action');
    await auditService.log({ req, userId: actor.id, action: `SIMULATOR_${action.toUpperCase()}`, entityType: 'Simulator', entityId: 'engine' });
    return simulatorEngine.status();
  },

  async setScenario(
    actor: Actor,
    installationId: string,
    scenario: SimulationScenario,
    note?: string,
    req?: Request,
  ) {
    const installation = await installationService.assertRead(actor, installationId);
    if (!(await installationService.canManage(actor, installation))) {
      throw forbidden('Only the owner or an administrator can change simulation scenarios');
    }
    const entry = SCENARIO_CATALOG.find((item) => item.key === scenario);
    if (!entry) throw new AppError(400, 'INVALID_SCENARIO', 'Unknown simulation scenario');
    if (!entry.appliesTo.includes(installation.type)) {
      throw new AppError(400, 'SCENARIO_NOT_APPLICABLE', `Scenario "${entry.label}" does not apply to this installation type`);
    }
    installation.simulation.enabled = true;
    installation.simulation.scenario = scenario;
    await installation.save();
    await SimulationScenarioModel.updateMany({ installation: installation._id, active: true }, { $set: { active: false, endedAt: new Date() } });
    const record = await SimulationScenarioModel.create({
      installation: installation._id,
      scenario,
      active: true,
      startedBy: actor.id,
      note,
    });
    simulatorEngine.resetState(String(installation._id));
    await auditService.log({
      req,
      userId: actor.id,
      action: 'SIMULATION_SCENARIO_SET',
      entityType: 'Installation',
      entityId: String(installation._id),
      changes: { scenario, note },
    });
    return { installation: { id: String(installation._id), code: installation.code, simulation: installation.simulation }, scenario: record.toJSON() };
  },

  async setEnabled(actor: Actor, installationId: string, enabled: boolean, req?: Request) {
    const installation = await installationService.assertRead(actor, installationId);
    if (!(await installationService.canManage(actor, installation))) {
      throw forbidden('Only the owner or an administrator can change simulation settings');
    }
    installation.simulation.enabled = enabled;
    await installation.save();
    await auditService.log({
      req,
      userId: actor.id,
      action: 'SIMULATION_TOGGLED',
      entityType: 'Installation',
      entityId: String(installation._id),
      changes: { enabled },
    });
    return installation.simulation;
  },

  async history(actor: Actor, installationId: string) {
    await installationService.assertRead(actor, installationId);
    return SimulationScenarioModel.find({ installation: installationId })
      .sort({ startedAt: -1 })
      .limit(50)
      .populate('startedBy', 'name')
      .lean();
  },

  async tickInstallation(actor: Actor, installationId: string) {
    const installation = await installationService.assertRead(actor, installationId);
    if (!(await installationService.canManage(actor, installation))) {
      throw forbidden('Only the owner or an administrator can tick the simulator for this installation');
    }
    return simulatorEngine.tickInstallation(String(installation._id));
  },
};
