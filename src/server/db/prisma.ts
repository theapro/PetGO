import { PrismaClient } from "@prisma/client";

declare global {
  var __petgoPrisma: PrismaClient | undefined;
}

export const prisma =
  global.__petgoPrisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  global.__petgoPrisma = prisma;
}
