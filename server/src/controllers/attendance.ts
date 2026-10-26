import type { Request, Response } from "express";
import * as attendanceService from "../services/attendance.js";
import type { AttendanceInput } from "../schemas/events.js";

export async function create(req: Request, res: Response): Promise<void> {
  res.status(201).json(await attendanceService.markAttendance(req.params.id as string, req.params.registrationId as string, req.auth!.userId, req.body as AttendanceInput));
}

export async function patch(req: Request, res: Response): Promise<void> {
  res.json(await attendanceService.updateAttendance(req.params.id as string, req.params.registrationId as string, req.auth!.userId, req.body as AttendanceInput));
}

export async function remove(req: Request, res: Response): Promise<void> {
  await attendanceService.deleteAttendance(req.params.id as string, req.params.registrationId as string, req.auth!.userId);
  res.status(204).send();
}
