import { PrismaClient } from "@prisma/client";
import { getConfig } from "./config.js";

// Prisma's schema reads DATABASE_URL directly. Populate the same safe local
// default used by the server config when a developer has not created .env yet.
process.env.DATABASE_URL ??= getConfig().databaseUrl;

export const prisma = new PrismaClient();

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
