import { checkDatabaseConnection } from "./connection.js";
import { disconnectPrismaClient } from "./client.js";

async function main(): Promise<void> {
  try {
    await checkDatabaseConnection();
    console.info("PostgreSQL connection verified.");
  } finally {
    await disconnectPrismaClient();
  }
}

main().catch((error: unknown) => {
  console.error("PostgreSQL connection check failed:", error);
  process.exitCode = 1;
});
