import type { Request, Response } from "express";
import type { PreferencesPatch } from "../schemas/preferences.js";
import { getPreferences, updatePreferences } from "../services/preferences.js";

export async function get(req: Request, res: Response): Promise<void> {
  res.json({ preferences: await getPreferences(req.auth!.userId) });
}

export async function patch(req: Request, res: Response): Promise<void> {
  res.json({ preferences: await updatePreferences(req.auth!.userId, req.body as PreferencesPatch) });
}
