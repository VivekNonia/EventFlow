import "dotenv/config";
import { resolve } from "node:path";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DATABASE_URL: z.string().min(1).default("file:./dev.db"),
  UPLOAD_DIR: z.string().trim().min(1).default("uploads"),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(24 * 30).default(24 * 7),
  APP_ORIGIN: z.string().trim().min(1).default("http://localhost:5173"),
  TRUST_PROXY: z.string().trim().regex(/^(?:true|false|[0-9]+)$/).default("false"),
});

export type AppConfig = {
  nodeEnv: "development" | "test" | "production";
  port: number;
  databaseUrl: string;
  uploadDir: string;
  appOrigin: string;
  allowedOrigins: readonly string[];
  sessionTtlHours: number;
  trustProxy: boolean | number;
  isProduction: boolean;
};

export function getConfig(): AppConfig {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(`Invalid server configuration: ${result.error.message}`);
  }
  const nodeEnv = result.data.NODE_ENV;
  if (nodeEnv === "production" && !process.env.DATABASE_URL?.trim()) {
    throw new Error("Invalid server configuration: DATABASE_URL must be set explicitly in production.");
  }
  let origin: URL;
  try {
    origin = new URL(result.data.APP_ORIGIN);
  } catch {
    throw new Error("Invalid server configuration: APP_ORIGIN must be a valid URL.");
  }
  if (!["http:", "https:"].includes(origin.protocol) || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
    throw new Error("Invalid server configuration: APP_ORIGIN must be an http(s) origin without a path.");
  }
  if (nodeEnv === "production" && origin.protocol !== "https:") {
    throw new Error("Invalid server configuration: APP_ORIGIN must use HTTPS in production.");
  }

  const appOrigin = origin.origin;
  const allowedOrigins = new Set<string>([appOrigin]);
  if (nodeEnv !== "production" && (origin.hostname === "localhost" || origin.hostname === "127.0.0.1")) {
    const sibling = new URL(appOrigin);
    sibling.hostname = origin.hostname === "localhost" ? "127.0.0.1" : "localhost";
    allowedOrigins.add(sibling.origin);
  }

  const trustProxyValue = result.data.TRUST_PROXY;
  if (nodeEnv === "production" && trustProxyValue === "true") {
    throw new Error("Invalid server configuration: TRUST_PROXY=true is not allowed in production; use a numeric hop count.");
  }
  const trustProxy = trustProxyValue === "true" ? true : trustProxyValue === "false" ? false : Number(trustProxyValue);

  return {
    nodeEnv,
    port: result.data.PORT,
    databaseUrl: result.data.DATABASE_URL,
    uploadDir: resolve(result.data.UPLOAD_DIR),
    appOrigin,
    allowedOrigins: [...allowedOrigins],
    sessionTtlHours: result.data.SESSION_TTL_HOURS,
    trustProxy,
    isProduction: nodeEnv === "production",
  };
}
