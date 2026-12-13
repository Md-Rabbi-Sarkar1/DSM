import { config } from "./config/env.js";
import app from "./app.js";

const server = app.listen(config.port, () => {
  console.info(`API server listening on port ${config.port}`);
});

server.on("error", (error: Error) => {
  console.error("API server failed to start:", error);
  process.exitCode = 1;
});

let isShuttingDown = false;

function shutdown(signal: NodeJS.Signals): void {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  console.info(`Received ${signal}; closing API server`);

  server.close((error) => {
    if (error) {
      console.error("API server shutdown failed:", error);
      process.exitCode = 1;
    }
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
