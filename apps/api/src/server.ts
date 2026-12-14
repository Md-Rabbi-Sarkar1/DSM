import { config } from "./config/env.js";
import app from "./app.js";
import {
  disconnectPrismaClient,
  getPrismaClient
} from "./database/client.js";
import { BookingRepository } from "./bookings/booking.repository.js";
import { BookingService } from "./bookings/booking.service.js";

const server = app.listen(config.port, () => {
  console.info(`API server listening on port ${config.port}`);
});
const bookingLifecycle = new BookingService(
  new BookingRepository(getPrismaClient)
);
const offerExpiryIntervalMs = 60_000;
let offerExpiryRun: Promise<void> | undefined;

function expireClosedOffers(): Promise<void> {
  if (offerExpiryRun) {
    return offerExpiryRun;
  }

  offerExpiryRun = bookingLifecycle
    .expireClosedOffers()
    .then((expiredCount) => {
      if (expiredCount > 0) {
        console.info(`Expired ${expiredCount} closed Product Offer(s)`);
      }
    })
    .catch((error: unknown) => {
      console.error("Product Offer expiry run failed:", error);
    })
    .finally(() => {
      offerExpiryRun = undefined;
    });

  return offerExpiryRun;
}

void expireClosedOffers();
const offerExpiryTimer = setInterval(
  () => void expireClosedOffers(),
  offerExpiryIntervalMs
);
offerExpiryTimer.unref();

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
  clearInterval(offerExpiryTimer);

  server.close((error) => {
    if (error) {
      console.error("API server shutdown failed:", error);
      process.exitCode = 1;
    }

    void (async () => {
      await offerExpiryRun;
      await disconnectPrismaClient();
    })().catch((disconnectError: unknown) => {
      console.error("API database shutdown failed:", disconnectError);
      process.exitCode = 1;
    });
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
