import type { Request, Response } from "express";
import * as exportService from "../services/exports.js";
import type { ExportEventsQuery, ExportRegistrationQuery } from "../schemas/events.js";

function beginCsv(res: Response, filename: string): void {
  res.status(200);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Cache-Control", "no-store");
}

export async function registrations(req: Request, res: Response): Promise<void> {
  const query = res.locals.validatedQuery as ExportRegistrationQuery;
  await exportService.validateRegistrationExport(req.auth!.userId, query);
  beginCsv(res, "registrations.csv");
  await exportService.streamRegistrationsCsv(res, req.auth!.userId, query);
  res.end();
}

export async function attendance(req: Request, res: Response): Promise<void> {
  const query = res.locals.validatedQuery as ExportRegistrationQuery;
  await exportService.validateRegistrationExport(req.auth!.userId, query);
  beginCsv(res, "attendance.csv");
  await exportService.streamAttendanceCsv(res, req.auth!.userId, query);
  res.end();
}

export async function events(req: Request, res: Response): Promise<void> {
  const query = res.locals.validatedQuery as ExportEventsQuery;
  await exportService.validateEventsExport(req.auth!.userId, query);
  beginCsv(res, "events.csv");
  await exportService.streamEventsCsv(res, req.auth!.userId, query);
  res.end();
}

export async function headRegistrations(req: Request, res: Response): Promise<void> {
  await exportService.validateRegistrationExport(req.auth!.userId, res.locals.validatedQuery as ExportRegistrationQuery);
  beginCsv(res, "registrations.csv");
  res.end();
}

export async function headAttendance(req: Request, res: Response): Promise<void> {
  await exportService.validateRegistrationExport(req.auth!.userId, res.locals.validatedQuery as ExportRegistrationQuery);
  beginCsv(res, "attendance.csv");
  res.end();
}

export async function headEvents(req: Request, res: Response): Promise<void> {
  await exportService.validateEventsExport(req.auth!.userId, res.locals.validatedQuery as ExportEventsQuery);
  beginCsv(res, "events.csv");
  res.end();
}
