import { getPrismaClient } from "./client.js";

export async function checkDatabaseConnection(): Promise<void> {
  const prisma = getPrismaClient();

  await prisma.$connect();
  await prisma.$queryRaw`SELECT 1`;
}
