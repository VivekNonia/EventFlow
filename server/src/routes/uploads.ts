import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import express, { Router } from "express";
import { join } from "node:path";
import { getConfig } from "../config.js";
import { badRequest } from "../errors.js";
import { requireAuth } from "../middleware/auth.js";
import { requireCsrf } from "../middleware/csrf.js";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function extensionForImage(contentType: string, image: Buffer): string | null {
  if (contentType === "image/jpeg" && image.length >= 3 && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff) return "jpg";
  if (contentType === "image/png" && image.length >= 8 && image.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (contentType === "image/webp" && image.length >= 12 && image.toString("ascii", 0, 4) === "RIFF" && image.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

export const uploadsRouter = Router();

uploadsRouter.post(
  "/event-cover",
  requireAuth,
  requireCsrf,
  express.raw({ type: IMAGE_TYPES, limit: MAX_IMAGE_SIZE }),
  async (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw badRequest("Upload a JPEG, PNG, or WebP image.");
    }

    const contentType = req.get("content-type")?.split(";", 1)[0].trim().toLowerCase() ?? "";
    const extension = extensionForImage(contentType, req.body);
    if (!extension) {
      throw badRequest("The image content does not match a supported JPEG, PNG, or WebP type.");
    }

    const fileName = `${randomUUID()}.${extension}`;
    const directory = join(getConfig().uploadDir, "event-covers");
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, fileName), req.body, { flag: "wx" });
    res.status(201).json({ cover_image_url: `/uploads/event-covers/${fileName}` });
  },
);
