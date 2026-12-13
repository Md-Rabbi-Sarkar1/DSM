import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

const envFilePath = fileURLToPath(new URL("../../.env", import.meta.url));
const envFile = dotenv.config({ path: envFilePath });

function isMissingFile(error: Error): boolean {
  return "code" in error && error.code === "ENOENT";
}

if (envFile.error && !isMissingFile(envFile.error)) {
  throw envFile.error;
}

const portValue = process.env.PORT;

if (!portValue) {
  throw new Error("Missing required environment variable: PORT");
}

const port = Number(portValue);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

export const config = {
  port
};
