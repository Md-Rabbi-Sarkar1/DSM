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

  app.disable("x-powered-by");
  app.use(requestLogger);
  app.use(
    "/api/v1/auth",
    createAuthRouter(accountRepository, dependencies.accessTokenVerifier)
  );
  app.use("/api/v1", healthRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
