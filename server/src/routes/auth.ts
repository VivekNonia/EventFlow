import { Router } from "express";
import { validateBody } from "../middleware/validate.js";
import { changePasswordSchema, loginSchema, registerSchema } from "../schemas/auth.js";
import { changePasswordRateLimit, loginRateLimit, registerRateLimit } from "../middleware/rate-limit.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { requireCsrf } from "../middleware/csrf.js";
import * as authController from "../controllers/auth.js";

export const authRouter = Router();

authRouter.post("/register", registerRateLimit, optionalAuth, requireCsrf, validateBody(registerSchema), authController.register);

authRouter.post("/login", loginRateLimit, optionalAuth, requireCsrf, validateBody(loginSchema), authController.login);

authRouter.get("/session", optionalAuth, authController.session);

authRouter.post("/logout", requireAuth, requireCsrf, authController.logout);

authRouter.post("/change-password", changePasswordRateLimit, requireAuth, requireCsrf, validateBody(changePasswordSchema), authController.changePassword);
