import { Router } from "express";
import type { AccountAuthorizationReader } from "../accounts/account.repository.js";
import type { AccessTokenVerifier } from "../auth/access-token-verifier.js";
import { authenticate } from "../auth/authenticate.js";

export function createAuthRouter(
  accounts: AccountAuthorizationReader,
  verifier?: AccessTokenVerifier
): Router {
  const router = Router();

  router.get("/me", authenticate(verifier, accounts), (req, res) => {
    if (!req.auth) {
      res.status(401).json({
        error: {
          code: "UNAUTHENTICATED",
          message: "Authentication required"
        }
      });
      return;
    }

    res.status(200).json({
      accountId: req.auth.accountId,
      roles: req.auth.roles
    });
  });

  return router;
}
