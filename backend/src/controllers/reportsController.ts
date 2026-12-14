import type { Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { requireUser } from '../middleware/auth';
import { reportService, assertReportRole } from '../services/reportService';

function send(res: Response, file: { filename: string; contentType: string; buffer: Buffer }) {
  res.setHeader('Content-Type', file.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
  res.setHeader('Content-Length', file.buffer.length);
  return res.send(file.buffer);
}

export const reportsController = {
  installations: asyncHandler(async (req, res) => {
    assertReportRole(requireUser(req));
    return send(res, await reportService.installationsCsv(requireUser(req)));
  }),

  alerts: asyncHandler(async (req, res) => {
    assertReportRole(requireUser(req));
    return send(res, await reportService.alertsCsv(requireUser(req), req.query as Record<string, unknown>));
  }),

  maintenance: asyncHandler(async (req, res) => {
    assertReportRole(requireUser(req));
    return send(res, await reportService.maintenanceCsv(requireUser(req), req.query as Record<string, unknown>));
  }),

  usage: asyncHandler(async (req, res) => {
    assertReportRole(requireUser(req));
    return send(res, await reportService.usageCsv(requireUser(req), req.query as Record<string, unknown>));
  }),

  loans: asyncHandler(async (req, res) => {
    return send(res, await reportService.loansCsv(requireUser(req)));
  }),

  payments: asyncHandler(async (req, res) => {
    return send(res, await reportService.paymentsCsv(requireUser(req)));
  }),

  installationPdf: asyncHandler(async (req, res) => {
    assertReportRole(requireUser(req));
    return send(res, await reportService.installationPdf(requireUser(req), req.params.id));
  }),
};
