import { Router } from "express";
import { prisma } from "../db.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", service: "eventflow-api", database: "ok" });
  } catch {
    res.status(503).json({ error: { code: "SERVICE_UNAVAILABLE", message: "The EVENTFLOW API is not ready." } });
  }
});
