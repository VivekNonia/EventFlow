import type { Request, Response } from "express";
import { issueCsrfToken } from "../middleware/csrf.js";

export async function csrf(req: Request, res: Response): Promise<void> {
  await issueCsrfToken(req, res);
}
