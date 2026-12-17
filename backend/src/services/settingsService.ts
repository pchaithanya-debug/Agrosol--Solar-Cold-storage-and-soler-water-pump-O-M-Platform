import type { Request } from 'express';
import { SystemSettingModel } from '../models/SystemSetting';
import { AppError, forbidden } from '../utils/AppError';
import { auditService } from './auditService';
import type { Actor } from './installationService';

interface SettingDefinition {
  key: string;
  value: unknown;
  description: string;
  group: string;
  editable: boolean;
}

export const DEFAULT_SETTINGS: SettingDefinition[] = [
  { key: 'system.name', value: 'Sunphora', description: 'Platform display name', group: 'General', editable: true },
  { key: 'system.supportEmail', value: 'support@sunphora.local', description: 'Support contact email shown to users', group: 'General', editable: true },
  { key: 'system.timezone', value: 'Asia/Kolkata', description: 'Reporting timezone', group: 'General', editable: true },
  { key: 'alerts.autoMaintenance', value: true, description: 'Automatically raise maintenance requests for critical conditions', group: 'Alerts', editable: true },
  { key: 'alerts.escalationMinutes', value: 30, description: 'Minutes before an unacknowledged warning escalates to critical', group: 'Alerts', editable: true },
  { key: 'alerts.silenceSeconds', value: 120, description: 'Telemetry silence before a sensor is marked offline', group: 'Alerts', editable: true },
  { key: 'maintenance.defaultDueDays', value: 3, description: 'Default due window for new maintenance requests', group: 'Maintenance', editable: true },
  { key: 'maintenance.preventiveLeadDays', value: 7, description: 'Days ahead of a preventive schedule to create a request', group: 'Maintenance', editable: true },
  { key: 'simulation.defaultIntervalMs', value: 15000, description: 'Default simulator tick interval in milliseconds', group: 'Simulation', editable: true },
  { key: 'simulation.autoStart', value: false, description: 'Start the simulator automatically when the API boots', group: 'Simulation', editable: true },
  { key: 'finance.currency', value: 'INR', description: 'Currency used across financing features', group: 'Finance', editable: false },
];

const EDITABLE_KEYS = new Set(DEFAULT_SETTINGS.filter((setting) => setting.editable).map((setting) => setting.key));

export const settingsService = {
  async all() {
    const stored = await SystemSettingModel.find().lean();
    const storedByKey = new Map(stored.map((item) => [item.key, item]));
    return DEFAULT_SETTINGS.map((definition) => {
      const record = storedByKey.get(definition.key);
      return {
        key: definition.key,
        value: record ? record.value : definition.value,
        description: definition.description,
        group: definition.group,
        editable: definition.editable,
        updatedAt: record?.updatedAt ?? null,
      };
    });
  },

  async get<T = unknown>(key: string, fallback: T): Promise<T> {
    const record = await SystemSettingModel.findOne({ key }).lean();
    if (record) return record.value as T;
    const definition = DEFAULT_SETTINGS.find((setting) => setting.key === key);
    return (definition ? (definition.value as T) : fallback);
  },

  async update(actor: Actor, updates: Array<{ key: string; value: unknown }>, req?: Request) {
    if (actor.role !== 'SUPER_ADMIN') throw forbidden('Only the super administrator can change system settings');
    for (const update of updates) {
      if (!EDITABLE_KEYS.has(update.key)) throw new AppError(400, 'SETTING_NOT_EDITABLE', `Setting "${update.key}" cannot be modified`);
    }
    const skipped = updates
      .filter((update) => update.key === 'simulation.defaultIntervalMs' && Number(update.value) < 3000)
      .map((update) => update.key);
    const effective = updates.filter((update) => !skipped.includes(update.key));
    await Promise.all(
      effective.map((update) => {
        const definition = DEFAULT_SETTINGS.find((setting) => setting.key === update.key);
        return SystemSettingModel.updateOne(
          { key: update.key },
          { $set: { value: update.value, description: definition?.description, updatedBy: actor.id } },
          { upsert: true },
        );
      }),
    );
    await auditService.log({
      req,
      action: 'SETTINGS_UPDATED',
      entityType: 'SystemSetting',
      entityId: 'system',
      changes: { keys: effective.map((update) => update.key) },
    });
    return this.all();
  },

  async reset(actor: Actor, key: string, req?: Request) {
    if (actor.role !== 'SUPER_ADMIN') throw forbidden('Only the super administrator can reset settings');
    const definition = DEFAULT_SETTINGS.find((setting) => setting.key === key);
    if (!definition) throw new AppError(404, 'SETTING_NOT_FOUND', 'Unknown setting key');
    await SystemSettingModel.deleteOne({ key });
    await auditService.log({ req, action: 'SETTING_RESET', entityType: 'SystemSetting', entityId: key });
    return this.all();
  },
};
