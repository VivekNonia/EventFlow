import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { basename, join, resolve, sep } from "node:path";
import { getConfig } from "./config.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { requestSecurity } from "./middleware/request-security.js";
import { authRouter } from "./routes/auth.js";
import { csrfRouter } from "./routes/csrf.js";
import { healthRouter } from "./routes/health.js";
import { preferencesRouter } from "./routes/preferences.js";
import { profileRouter } from "./routes/profile.js";
import { eventsRouter } from "./routes/events.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { activityRouter } from "./routes/activity.js";
import { exportsRouter } from "./routes/exports.js";
import { uploadsRouter } from "./routes/uploads.js";

export function createApp() {
  const config = getConfig();
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);
  app.use(helmet());
  app.use(cookieParser());
  app.use("/uploads/event-covers", express.static(join(config.uploadDir, "event-covers"), {
    fallthrough: false,
    index: false,
    dotfiles: "deny",
    immutable: true,
    maxAge: "1y",
  }));
  app.use("/api", requestSecurity);
  app.use(express.json({ limit: "50kb" }));

  app.use("/api/health", healthRouter);
  app.use("/api/csrf", csrfRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/profile", profileRouter);
  app.use("/api/preferences", preferencesRouter);
  app.use("/api/events", eventsRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/activity", activityRouter);
  app.use("/api/exports", exportsRouter);
  app.use("/api/uploads", uploadsRouter);

  if (config.isProduction) {
    const clientDistPath = resolve(process.cwd(), "dist");
    app.use(express.static(clientDistPath, {
      index: false,
      setHeaders: (res, filePath) => {
        if (basename(filePath) === "index.html") {
          res.setHeader("Cache-Control", "no-cache");
        } else if (filePath.includes(`${sep}assets${sep}`)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        } else {
          res.setHeader("Cache-Control", "public, max-age=3600");
        }
      },
    }));

    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res, next) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(join(clientDistPath, "index.html"), { cacheControl: false }, (error) => {
        if (error) next(error);
      });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
