import type { Request, Response } from "express";
import { getDashboardMetrics } from "../services/dashboard.js";
import { getDashboardAnalytics } from "../services/dashboard.js";
import type { AnalyticsQuery } from "../schemas/events.js";

export async function metrics(req: Request, res: Response): Promise<void> {
  res.json(await getDashboardMetrics(req.auth!.userId));
}

export async function analytics(req: Request, res: Response): Promise<void> {
  res.json(await getDashboardAnalytics(req.auth!.userId, res.locals.validatedQuery as AnalyticsQuery));
}
