import { Router } from "express";
import { optionalAuth } from "../middleware/auth.js";
import { csrf } from "../controllers/csrf.js";

export const csrfRouter = Router();

csrfRouter.get("/", optionalAuth, csrf);
