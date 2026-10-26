import rateLimit from "express-rate-limit";

const commonOptions = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: "RATE_LIMITED", message: "Too many authentication attempts. Please try again later." } },
};

export const loginRateLimit = rateLimit({ ...commonOptions, limit: 10 });
export const registerRateLimit = rateLimit({ ...commonOptions, limit: 10 });
export const changePasswordRateLimit = rateLimit({ ...commonOptions, limit: 5 });
