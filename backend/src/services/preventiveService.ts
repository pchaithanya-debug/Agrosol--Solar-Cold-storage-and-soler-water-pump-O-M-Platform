import { ServiceScheduleModel } from '../models/ServiceSchedule';
import { InstallationModel } from '../models/Installation';
import { maintenanceService } from './maintenanceService';

let lastRun = 0;

export const preventiveService = {
  async run(force = false): Promise<{ created: number; checked: number }> {
    if (!force && Date.now() - lastRun < 10 * 60 * 1000) return { created: 0, checked: 0 };
    lastRun = Date.now();
    const schedules = await ServiceScheduleModel.find({ active: true, autoCreateRequest: true }).lean();
    let created = 0;
    let checked = 0;
    const now = Date.now();
    for (const schedule of schedules) {
      const installation = await InstallationModel.findById(schedule.installation);
      if (!installation || !installation.active) continue;
      checked += 1;
      let due = false;
      let description = '';
      let dueDate: Date | undefined;
      if (schedule.basis === 'DATE' && schedule.nextDueDate) {
        due = new Date(schedule.nextDueDate).getTime() <= now;
        dueDate = new Date(schedule.nextDueDate);
        description = `Scheduled preventive service due on ${new Date(schedule.nextDueDate).toLocaleDateString('en-IN')}.`;
      } else if (schedule.basis === 'OPERATING_HOURS') {
        const currentHours = installation.waterPump?.totalOperatingHours ?? 0;
        const nextDueHours = schedule.nextDueHours ?? (schedule.lastServiceHours ?? 0) + (schedule.intervalHours ?? 500);
        due = currentHours >= nextDueHours;
        description = `Operating-hour service due at ${nextDueHours}h (current ${currentHours.toFixed(1)}h).`;
        dueDate = new Date(now + 7 * 86400000);
      }
      if (due) {
        try {
          const request = await maintenanceService.createPreventive(installation, String(schedule._id), {
            title: `Preventive service: ${schedule.name}`,
            description,
            priority: 'MEDIUM',
            dueDate,
          });
          if (request) created += 1;
        } catch (error) {
          console.error('[preventive] failed to create request', error);
        }
      }
    }
    return { created, checked };
  },
};
