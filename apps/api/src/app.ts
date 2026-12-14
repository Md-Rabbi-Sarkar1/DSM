import express from "express";
import {
  AccountRepository,
  type AccountAuthorizationReader
} from "./accounts/account.repository.js";
import type { AccessTokenVerifier } from "./auth/access-token-verifier.js";
import { getPrismaClient } from "./database/client.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFoundHandler } from "./middleware/not-found.js";
import { requestLogger } from "./middleware/request-logger.js";
import { createAuthRouter } from "./routes/auth.js";
import { createCatalogRouter } from "./routes/catalog.js";
import { createSellerRouter } from "./routes/sellers.js";
import { CatalogRepository } from "./catalog/catalog.repository.js";
import { CatalogService } from "./catalog/catalog.service.js";
import { BookingRepository } from "./bookings/booking.repository.js";
import { BookingService } from "./bookings/booking.service.js";
import { SellerRepository } from "./sellers/seller.repository.js";
import { SellerService } from "./sellers/seller.service.js";
import { createBookingRouter } from "./routes/bookings.js";
import { healthRouter } from "./routes/health.js";

export interface AppDependencies {
  accountRepository?: AccountAuthorizationReader;
  accessTokenVerifier?: AccessTokenVerifier;
}

export function createApp(dependencies: AppDependencies = {}) {
  const app = express();
  const accountRepository =
    dependencies.accountRepository ??
    new AccountRepository(getPrismaClient);
  const sellerService = new SellerService(
    new SellerRepository(getPrismaClient)
  );
  const catalogService = new CatalogService(
    new CatalogRepository(getPrismaClient)
  );
  const bookingService = new BookingService(
    new BookingRepository(getPrismaClient)
  );

  app.disable("x-powered-by");
  app.use(requestLogger);
  app.use(express.json({ limit: "32kb" }));
  app.use(
    "/api/v1/auth",
    createAuthRouter(accountRepository, dependencies.accessTokenVerifier)
  );
  app.use(
    "/api/v1",
    createSellerRouter(
      accountRepository,
      sellerService,
      dependencies.accessTokenVerifier
    )
  );
  app.use(
    "/api/v1",
    createBookingRouter(
      accountRepository,
      bookingService,
      dependencies.accessTokenVerifier
    )
  );
  app.use(
    "/api/v1",
    createCatalogRouter(
      accountRepository,
      catalogService,
      dependencies.accessTokenVerifier
    )
  );
  app.use("/api/v1", healthRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
