import type { Request, Response } from "express";
import type { ProfilePatch } from "../schemas/profile.js";
import { getProfile, updateProfile } from "../services/profile.js";

export async function get(req: Request, res: Response): Promise<void> {
  res.json({ profile: await getProfile(req.auth!.userId) });
}

export async function patch(req: Request, res: Response): Promise<void> {
  res.json({ profile: await updateProfile(req.auth!.userId, req.body as ProfilePatch) });
}
