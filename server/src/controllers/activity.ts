import type { Request, Response } from "express";
import { listActivity } from "../services/activity.js";
import type { ActivityQuery } from "../schemas/events.js";

export async function list(req: Request, res: Response): Promise<void> {
  const query = res.locals.validatedQuery as ActivityQuery;
  res.json(await listActivity(req.auth!.userId, query.page, query.page_size));
}
