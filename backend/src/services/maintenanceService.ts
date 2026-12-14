import type { Request } from 'express';
import { Types } from 'mongoose';
import { MaintenanceRequestModel, type MaintenanceRequest } from '../models/MaintenanceRequest';
import { MaintenanceRecordModel } from '../models/MaintenanceRecord';
import { TechnicianAssignmentModel } from '../models/TechnicianAssignment';
import { ServiceScheduleModel } from '../models/ServiceSchedule';
import { AlertModel } from '../models/Alert';
import { InstallationModel, type Installation, type InstallationDoc } from '../models/Installation';
import { UserModel } from '../models/User';
import { AppError, forbidden, notFound } from '../utils/AppError';
import type { MaintenanceStatus, Priority } from '../constants';
import { MAINTENANCE_CODE_PREFIX, makeCode } from '../utils/ids';
import { parsePagination, parseSort } from '../utils/pagination';
import { buildPaginationMeta } from '../utils/response';
import { auditService } from './auditService';
import { notificationService } from './notificationService';
import { installationService, type Actor } from './installationService';
import { emitToInstallation, emitToUser } from './realtime';
import { healthService } from './healthService';

const ALLOWED_TRANSITIONS: Record<MaintenanceStatus, MaintenanceStatus[]> = {
  OPEN: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['RESOLVED', 'CANCELLED'],
  RESOLVED: ['CLOSED', 'IN_PROGRESS'],
  CLOSED: [],
  CANCELLED: [],
};

function canCreateFor(actor: Actor) {
  return ['SUPER_ADMIN', 'OWNER', 'FARMER'].includes(actor.role);
}

async function populateRequest(id: string) {
  return MaintenanceRequestModel.findById(id)
    .populate('installation', 'code name type location operationalStatus owner farmer')
    .populate('assignedTechnician', 'name email phone')
    .populate('raisedBy', 'name email role');
}

async function assertRequestAccess(actor: Actor, request: MaintenanceRequest & { _id: unknown }) {
  if (['SUPER_ADMIN', 'FINANCE'].includes(actor.role)) return;
  if (actor.role === 'TECHNICIAN') {
    if (String(request.assignedTechnician ?? '') === actor.id) return;
    throw forbidden('This task is not assigned to you');
  }
  const installation = await InstallationModel.findById(request.installation).select('owner farmer').lean();
  if (!installation) throw notFound('Installation not found');
  if (actor.role === 'OWNER' && String(installation.owner) === actor.id) return;
  if (actor.role === 'FARMER' && (String(installation.farmer ?? '') === actor.id || String(request.raisedBy ?? '') === actor.id)) return;
  throw forbidden('You do not have access to this maintenance request');
}

async function notifyAdminsAndStakeholders(
  installation: Pick<Installation, 'owner' | 'farmer'>,
  payload: { title: string; message: string; link?: string; severity?: 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL' },
) {
  const admins = await UserModel.find({ role: 'SUPER_ADMIN', active: true }).select('_id').lean();
  await notificationService.notifyUsers(
    [String(installation.owner), installation.farmer ? String(installation.farmer) : undefined, ...admins.map((a) => String(a._id))],
    {
      category: 'MAINTENANCE',
      severity: payload.severity ?? 'INFO',
      title: payload.title,
      message: payload.message,
      link: payload.link,
    },
  );
}

export const maintenanceService = {
  async create(
    actor: Actor,
    input: { installation: string; title: string; description?: string; priority?: Priority; dueDate?: string },
    req?: Request,
  ) {
    if (!canCreateFor(actor)) throw forbidden('You cannot raise maintenance requests');
    const installation = await installationService.assertRead(actor, input.installation);
    if (!installation.active) throw new AppError(400, 'INSTALLATION_INACTIVE', 'Cannot raise maintenance for an inactive installation');
    const request = await MaintenanceRequestModel.create({
      code: makeCode(MAINTENANCE_CODE_PREFIX),
      installation: installation._id,
      raisedBy: actor.id,
      source: 'MANUAL',
      title: input.title,
      description: input.description,
      priority: input.priority ?? 'MEDIUM',
      status: 'OPEN',
      dueDate: input.dueDate,
      timeline: [{ status: 'OPEN', at: new Date(), by: actor.id, note: 'Request created' }],
    });
    await auditService.log({
      req,
      action: 'MAINTENANCE_CREATED',
      entityType: 'MaintenanceRequest',
      entityId: String(request._id),
      changes: { installation: input.installation, priority: request.priority },
    });
    await notifyAdminsAndStakeholders(installation, {
      title: 'New maintenance request',
      message: `${request.title} raised for ${installation.name}.`,
      link: `/maintenance/${String(request._id)}`,
      severity: 'WARNING',
    });
    emitToInstallation(input.installation, 'maintenance:new', request.toJSON());
    return populateRequest(String(request._id));
  },

  async createFromAlert(
    installation: InstallationDoc,
    alertId: string,
    data: { title: string; description: string; priority: Priority },
  ) {
    const existing = await MaintenanceRequestModel.findOne({ alert: alertId }).lean();
    if (existing) return existing;
    const request = await MaintenanceRequestModel.create({
      code: makeCode(MAINTENANCE_CODE_PREFIX),
      installation: installation._id,
      source: 'ALERT',
      title: data.title,
      description: data.description,
      priority: data.priority,
      status: 'OPEN',
      alert: alertId,
      timeline: [{ status: 'OPEN', at: new Date(), note: 'Automatically created from critical alert' }],
    });
    await AlertModel.updateOne({ _id: alertId }, { $set: { maintenanceRequest: request._id } });
    await notifyAdminsAndStakeholders(installation, {
      title: 'Critical fault requires maintenance',
      message: `${data.title} — automatic work order ${request.code} created.`,
      link: `/maintenance/${String(request._id)}`,
      severity: 'CRITICAL',
    });
    await auditService.log({
      action: 'MAINTENANCE_AUTO_CREATED',
      entityType: 'MaintenanceRequest',
      entityId: String(request._id),
      changes: { alert: alertId, installation: String(installation._id) },
    });
    emitToInstallation(String(installation._id), 'maintenance:new', request.toJSON());
    return request;
  },

  async createPreventive(
    installation: InstallationDoc,
    scheduleId: string,
    data: { title: string; description: string; priority: Priority; dueDate?: Date },
  ) {
    const existing = await MaintenanceRequestModel.findOne({
      installation: installation._id,
      schedule: scheduleId,
      source: 'PREVENTIVE',
      status: { $in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] },
    }).lean();
    if (existing) return existing;
    const request = await MaintenanceRequestModel.create({
      code: makeCode(MAINTENANCE_CODE_PREFIX),
      installation: installation._id,
      source: 'PREVENTIVE',
      title: data.title,
      description: data.description,
      priority: data.priority,
      status: 'OPEN',
      schedule: scheduleId,
      dueDate: data.dueDate,
      timeline: [{ status: 'OPEN', at: new Date(), note: 'Generated from preventive service schedule' }],
    });
    await notifyAdminsAndStakeholders(installation, {
      title: 'Preventive maintenance due',
      message: `${data.title} for ${installation.name}.`,
      link: `/maintenance/${String(request._id)}`,
      severity: 'INFO',
    });
    await auditService.log({
      action: 'MAINTENANCE_PREVENTIVE_CREATED',
      entityType: 'MaintenanceRequest',
      entityId: String(request._id),
      changes: { schedule: scheduleId, installation: String(installation._id) },
    });
    emitToInstallation(String(installation._id), 'maintenance:new', request.toJSON());
    return request;
  },

  async list(actor: Actor, query: Record<string, unknown>) {
    const { page, limit, skip } = parsePagination(query);
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    if (query.priority) filter.priority = query.priority;
    if (query.source) filter.source = query.source;
    if (query.installation) filter.installation = new Types.ObjectId(String(query.installation));
    if (query.technician) filter.assignedTechnician = new Types.ObjectId(String(query.technician));

    if (actor.role === 'TECHNICIAN') {
      filter.assignedTechnician = new Types.ObjectId(actor.id);
    } else if (actor.role === 'OWNER') {
      const ids = await InstallationModel.find({ owner: actor.id }).distinct('_id');
      filter.installation = { $in: ids };
    } else if (actor.role === 'FARMER') {
      const ids = await InstallationModel.find({ farmer: actor.id }).distinct('_id');
      filter.$or = [{ installation: { $in: ids } }, { raisedBy: new Types.ObjectId(actor.id) }];
    } else if (!['SUPER_ADMIN', 'FINANCE'].includes(actor.role)) {
      filter.installation = { $in: [] };
    }
    if (query.search) {
      const term = String(query.search).trim();
      filter.$and = [
        ...((filter.$and as unknown[]) ?? []),
        { $or: [{ title: { $regex: term, $options: 'i' } }, { code: { $regex: term, $options: 'i' } }, { description: { $regex: term, $options: 'i' } }] },
      ];
    }
    const sort = parseSort(query.sort, ['createdAt', 'dueDate', 'priority', 'status'], '-createdAt');
    const [items, total] = await Promise.all([
      MaintenanceRequestModel.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('installation', 'code name type location operationalStatus')
        .populate('assignedTechnician', 'name email')
        .populate('raisedBy', 'name role'),
      MaintenanceRequestModel.countDocuments(filter),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async getById(actor: Actor, id: string) {
    const request = await MaintenanceRequestModel.findById(id);
    if (!request) throw notFound('Maintenance request not found');
    await assertRequestAccess(actor, request);
    const record = await MaintenanceRecordModel.findOne({ request: id }).lean();
    const assignments = await TechnicianAssignmentModel.find({ request: id })
      .sort({ assignedAt: -1 })
      .populate('technician', 'name email phone')
      .lean();
    const populated = await populateRequest(id);
    return { request: populated?.toJSON(), record, assignments };
  },

  async assign(
    actor: Actor,
    id: string,
    input: { technicianId: string; notes?: string; dueDate?: string },
    req?: Request,
  ) {
    const request = await MaintenanceRequestModel.findById(id);
    if (!request) throw notFound('Maintenance request not found');
    const installation = await InstallationModel.findById(request.installation);
    if (!installation) throw notFound('Installation not found');
    if (actor.role !== 'SUPER_ADMIN' && String(installation.owner) !== actor.id) {
      throw forbidden('Only the owner or an administrator can assign technicians');
    }
    if (['CLOSED', 'CANCELLED'].includes(request.status)) {
      throw new AppError(400, 'INVALID_STATE', 'Cannot assign a closed or cancelled request');
    }
    const technician = await UserModel.findById(input.technicianId).lean();
    if (!technician || technician.role !== 'TECHNICIAN') {
      throw new AppError(400, 'INVALID_TECHNICIAN', 'Selected user is not a technician');
    }
    request.assignedTechnician = new Types.ObjectId(input.technicianId);
    request.assignedBy = new Types.ObjectId(actor.id);
    request.assignedAt = new Date();
    if (input.dueDate) request.dueDate = new Date(input.dueDate);
    if (request.status === 'OPEN') request.status = 'ASSIGNED';
    request.timeline.push({
      status: 'ASSIGNED',
      at: new Date(),
      by: new Types.ObjectId(actor.id),
      note: input.notes ?? `Assigned to ${technician.name}`,
    });
    await request.save();
    await TechnicianAssignmentModel.create({
      request: request._id,
      technician: technician._id,
      assignedBy: actor.id,
      notes: input.notes,
    });
    await auditService.log({
      req,
      action: 'MAINTENANCE_ASSIGNED',
      entityType: 'MaintenanceRequest',
      entityId: id,
      changes: { technician: technician.name },
    });
    await notificationService.notifyUsers([String(technician._id)], {
      category: 'ASSIGNMENT',
      severity: 'WARNING',
      title: 'New maintenance task assigned',
      message: `${request.title} at ${installation.name}. Priority: ${request.priority}.`,
      link: `/maintenance/${id}`,
    });
    emitToUser(String(technician._id), 'maintenance:assigned', request.toJSON());
    emitToInstallation(String(installation._id), 'maintenance:updated', request.toJSON());
    return populateRequest(id);
  },

  async updateStatus(
    actor: Actor,
    id: string,
    input: { status: MaintenanceStatus; note?: string; diagnosis?: string; resolutionNotes?: string; cancelReason?: string },
    req?: Request,
  ) {
    const request = await MaintenanceRequestModel.findById(id);
    if (!request) throw notFound('Maintenance request not found');
    await assertRequestAccess(actor, request);
    const from = request.status as MaintenanceStatus;
    const to = input.status;
    if (from === to) throw new AppError(400, 'NO_CHANGE', 'Request is already in this status');
    if (!ALLOWED_TRANSITIONS[from].includes(to)) {
      throw new AppError(400, 'INVALID_TRANSITION', `Cannot move a request from ${from} to ${to}`);
    }
    if (actor.role === 'TECHNICIAN' && String(request.assignedTechnician ?? '') !== actor.id) {
      throw forbidden('Only the assigned technician can progress this task');
    }
    if (to === 'ASSIGNED' && !request.assignedTechnician) {
      throw new AppError(400, 'ASSIGNMENT_REQUIRED', 'Assign a technician before moving to ASSIGNED');
    }
    if (to === 'CANCELLED') {
      if (!input.cancelReason) throw new AppError(400, 'CANCEL_REASON_REQUIRED', 'A cancellation reason is required');
      if (['CLOSED', 'CANCELLED'].includes(from)) throw new AppError(400, 'INVALID_STATE', 'Request cannot be cancelled');
      request.cancelReason = input.cancelReason;
      request.cancelledBy = new Types.ObjectId(actor.id);
    }
    if (to === 'RESOLVED') {
      if (!input.resolutionNotes && !request.resolutionNotes) {
        throw new AppError(400, 'RESOLUTION_REQUIRED', 'Resolution notes are required');
      }
      request.resolvedAt = new Date();
      if (input.resolutionNotes) request.resolutionNotes = input.resolutionNotes;
      if (request.alert) {
        await AlertModel.updateOne(
          { _id: request.alert, status: { $in: ['OPEN', 'ACKNOWLEDGED'] } },
          { $set: { status: 'RESOLVED', resolvedAt: new Date(), resolvedBy: new Types.ObjectId(actor.id), 'meta.resolutionNote': 'Resolved via maintenance' } },
        );
      }
      if (request.assignedTechnician) {
        await MaintenanceRecordModel.findOneAndUpdate(
          { request: request._id },
          { $setOnInsert: { request: request._id, installation: request.installation, technician: request.assignedTechnician }, $set: { completedAt: new Date() } },
          { upsert: true },
        );
      }
    }
    if (to === 'CLOSED') {
      request.closedAt = new Date();
      if (request.schedule) {
        const schedule = await ServiceScheduleModel.findById(request.schedule);
        if (schedule) {
          const installation = await InstallationModel.findById(request.installation).lean();
          schedule.lastServicedAt = new Date();
          if (schedule.basis === 'OPERATING_HOURS') {
            schedule.lastServiceHours = installation?.waterPump?.totalOperatingHours ?? schedule.lastServiceHours ?? 0;
            schedule.nextDueHours = (schedule.lastServiceHours ?? 0) + (schedule.intervalHours ?? 500);
          } else {
            schedule.nextDueDate = new Date(Date.now() + (schedule.intervalDays ?? 90) * 86400000);
          }
          await schedule.save();
        }
      }
    }
    if (input.diagnosis) request.diagnosis = input.diagnosis;
    if (input.resolutionNotes) request.resolutionNotes = input.resolutionNotes;
    request.status = to;
    request.timeline.push({ status: to, at: new Date(), by: new Types.ObjectId(actor.id), note: input.note ?? input.cancelReason });
    await request.save();

    await auditService.log({
      req,
      action: to === 'CANCELLED' ? 'MAINTENANCE_CANCELLED' : 'MAINTENANCE_STATUS_CHANGED',
      entityType: 'MaintenanceRequest',
      entityId: id,
      changes: { from, to },
    });

    const installation = await InstallationModel.findById(request.installation).lean();
    if (installation) {
      await notificationService.notifyUsers(
        [
          String(installation.owner),
          installation.farmer ? String(installation.farmer) : undefined,
          request.assignedTechnician ? String(request.assignedTechnician) : undefined,
          request.raisedBy ? String(request.raisedBy) : undefined,
        ],
        {
          category: 'MAINTENANCE',
          severity: to === 'RESOLVED' || to === 'CLOSED' ? 'SUCCESS' : 'INFO',
          title: `Maintenance ${to.replace('_', ' ').toLowerCase()}`,
          message: `${request.title} — ${to}`,
          link: `/maintenance/${id}`,
        },
      );
    }
    if (to === 'RESOLVED' || to === 'CLOSED') {
      await healthService.maybeCompute(String(request.installation), 0);
    }
    emitToInstallation(String(request.installation), 'maintenance:updated', request.toJSON());
    return populateRequest(id);
  },

  async saveRecord(
    actor: Actor,
    id: string,
    input: {
      diagnosis?: string;
      notes?: string;
      labourCostPaise?: number;
      activities?: Array<{ description: string; performedAt?: string }>;
      componentsReplaced?: Array<{ name: string; quantity?: number; unitCostPaise?: number }>;
      expenses?: Array<{ label: string; amountPaise: number; note?: string }>;
    },
    req?: Request,
  ) {
    const request = await MaintenanceRequestModel.findById(id);
    if (!request) throw notFound('Maintenance request not found');
    await assertRequestAccess(actor, request);
    if (actor.role === 'TECHNICIAN' && String(request.assignedTechnician ?? '') !== actor.id) {
      throw forbidden('Only the assigned technician can record work');
    }
    if (!['ASSIGNED', 'IN_PROGRESS', 'RESOLVED'].includes(request.status)) {
      throw new AppError(400, 'INVALID_STATE', 'Work can only be recorded on active or resolved tasks');
    }
    if (!request.assignedTechnician) throw new AppError(400, 'ASSIGNMENT_REQUIRED', 'No technician assigned');
    const record = await MaintenanceRecordModel.findOne({ request: id }) ?? new MaintenanceRecordModel({
      request: request._id,
      installation: request.installation,
      technician: request.assignedTechnician,
      startedAt: request.status === 'ASSIGNED' ? new Date() : undefined,
    });
    if (input.diagnosis) record.diagnosis = input.diagnosis;
    if (input.notes) record.notes = input.notes;
    if (input.labourCostPaise !== undefined) record.labourCostPaise = input.labourCostPaise;
    if (input.activities) {
      record.activities.push(
        ...input.activities.map((activity) => ({
          description: activity.description,
          performedAt: activity.performedAt ? new Date(activity.performedAt) : new Date(),
          by: new Types.ObjectId(actor.id),
        })),
      );
    }
    if (input.componentsReplaced) {
      record.componentsReplaced.push(
        ...input.componentsReplaced.map((component) => ({
          name: component.name,
          quantity: component.quantity ?? 1,
          unitCostPaise: component.unitCostPaise ?? 0,
        })),
      );
    }
    if (input.expenses) record.expenses.push(...input.expenses);
    const componentsTotal = record.componentsReplaced.reduce((sum, c) => sum + (c.quantity ?? 0) * (c.unitCostPaise ?? 0), 0);
    const expensesTotal = record.expenses.reduce((sum, e) => sum + (e.amountPaise ?? 0), 0);
    record.totalCostPaise = (record.labourCostPaise ?? 0) + componentsTotal + expensesTotal;
    if (request.status === 'RESOLVED' || request.status === 'CLOSED') {
      record.completedAt = record.completedAt ?? new Date();
    }
    await record.save();
    request.totalCostPaise = record.totalCostPaise;
    if (input.diagnosis) request.diagnosis = input.diagnosis;
    await request.save();
    await auditService.log({
      req,
      action: 'MAINTENANCE_RECORD_UPDATED',
      entityType: 'MaintenanceRecord',
      entityId: String(record._id),
      changes: { totalCostPaise: record.totalCostPaise },
    });
    return record.toJSON();
  },

  async getRecord(actor: Actor, id: string) {
    const request = await MaintenanceRequestModel.findById(id);
    if (!request) throw notFound('Maintenance request not found');
    await assertRequestAccess(actor, request);
    return MaintenanceRecordModel.findOne({ request: id }).lean();
  },

  async listSchedules(actor: Actor, query: Record<string, unknown>) {
    const filter: Record<string, unknown> = {};
    if (query.installation) filter.installation = new Types.ObjectId(String(query.installation));
    if (actor.role === 'OWNER') {
      const ids = await InstallationModel.find({ owner: actor.id }).distinct('_id');
      filter.installation = { $in: ids };
    } else if (actor.role === 'FARMER') {
      const ids = await InstallationModel.find({ farmer: actor.id }).distinct('_id');
      filter.installation = { $in: ids };
    } else if (actor.role === 'TECHNICIAN') {
      const ids = await InstallationModel.find({ _id: { $in: await MaintenanceRequestModel.find({ assignedTechnician: actor.id }).distinct('installation') } }).distinct('_id');
      filter.installation = { $in: ids };
    }
    const schedules = await ServiceScheduleModel.find(filter)
      .populate('installation', 'code name type waterPump')
      .sort({ nextDueDate: 1 })
      .lean();
    const now = Date.now();
    return schedules.map((schedule) => {
      const intervalDays = schedule.intervalDays ?? 90;
      const intervalHours = schedule.intervalHours ?? 500;
      const installation = schedule.installation as unknown as { waterPump?: { totalOperatingHours?: number }; _id?: unknown };
      const currentHours = installation?.waterPump?.totalOperatingHours ?? schedule.lastServiceHours ?? 0;
      const remainingHours = schedule.basis === 'OPERATING_HOURS' ? Math.max(0, (schedule.nextDueHours ?? 0) - currentHours) : null;
      const remainingDays = schedule.nextDueDate ? Math.ceil((new Date(schedule.nextDueDate).getTime() - now) / 86400000) : null;
      const overdue =
        schedule.active &&
        ((schedule.basis === 'DATE' && schedule.nextDueDate && new Date(schedule.nextDueDate).getTime() < now) ||
          (schedule.basis === 'OPERATING_HOURS' && (schedule.nextDueHours ?? 0) <= currentHours));
      return { ...schedule, currentHours, remainingHours, remainingDays, overdue, intervalDays, intervalHours };
    });
  },

  async createSchedule(actor: Actor, input: Record<string, unknown>, req?: Request) {
    if (!['SUPER_ADMIN', 'OWNER'].includes(actor.role)) throw forbidden('Only owners or administrators can manage schedules');
    const installation = await installationService.assertRead(actor, String(input.installation));
    await installationService.assertManage(actor, installation);
    const schedule = await ServiceScheduleModel.create({
      installation: installation._id,
      name: input.name,
      basis: input.basis,
      intervalDays: input.intervalDays,
      intervalHours: input.intervalHours,
      lastServicedAt: new Date(),
      lastServiceHours: installation.waterPump?.totalOperatingHours ?? 0,
      nextDueDate: input.basis === 'DATE' ? new Date(Date.now() + Number(input.intervalDays ?? 90) * 86400000) : undefined,
      nextDueHours: input.basis === 'OPERATING_HOURS' ? Number(installation.waterPump?.totalOperatingHours ?? 0) + Number(input.intervalHours ?? 500) : undefined,
      autoCreateRequest: input.autoCreateRequest ?? true,
    });
    await auditService.log({ req, action: 'SERVICE_SCHEDULE_CREATED', entityType: 'ServiceSchedule', entityId: String(schedule._id) });
    return schedule;
  },

  async updateSchedule(actor: Actor, id: string, input: Record<string, unknown>, req?: Request) {
    if (!['SUPER_ADMIN', 'OWNER'].includes(actor.role)) throw forbidden('Only owners or administrators can manage schedules');
    const schedule = await ServiceScheduleModel.findById(id);
    if (!schedule) throw notFound('Service schedule not found');
    const installation = await InstallationModel.findById(schedule.installation);
    if (!installation) throw notFound('Installation not found');
    await installationService.assertManage(actor, installation);
    if (input.name !== undefined) schedule.name = String(input.name);
    if (input.intervalDays !== undefined) {
      schedule.intervalDays = Number(input.intervalDays);
      schedule.nextDueDate = new Date(Date.now() + schedule.intervalDays * 86400000);
    }
    if (input.intervalHours !== undefined) {
      schedule.intervalHours = Number(input.intervalHours);
      schedule.nextDueHours = (installation.waterPump?.totalOperatingHours ?? 0) + schedule.intervalHours;
    }
    if (input.active !== undefined) schedule.active = Boolean(input.active);
    if (input.autoCreateRequest !== undefined) schedule.autoCreateRequest = Boolean(input.autoCreateRequest);
    await schedule.save();
    await auditService.log({ req, action: 'SERVICE_SCHEDULE_UPDATED', entityType: 'ServiceSchedule', entityId: id, changes: input });
    return schedule;
  },
};
