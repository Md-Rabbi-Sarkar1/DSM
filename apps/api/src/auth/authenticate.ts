import type { RequestHandler } from "express";
import type { AccountAuthorizationReader } from "../accounts/account.repository.js";
import type { AccessTokenVerifier } from "./access-token-verifier.js";
import type { AuthenticatedAccount } from "./auth-context.js";

const bearerTokenPattern = /^Bearer +([A-Za-z0-9\-._~+/]+=*)$/i;
const uuidPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

function authenticationError(
  res: Parameters<RequestHandler>[1],
  status: number,
  code: string,
  message: string
): void {
  res.status(status).json({ error: { code, message } });
}

export function authenticate(
  verifier: AccessTokenVerifier | undefined,
  accounts: AccountAuthorizationReader
): RequestHandler {
  return async (req, res, next) => {
    if (!verifier) {
      authenticationError(
        res,
        503,
        "AUTHENTICATION_NOT_CONFIGURED",
        "Authentication provider is not configured"
      );
      return;
    }

    const match = bearerTokenPattern.exec(req.get("authorization")?.trim() ?? "");

    if (!match) {
      authenticationError(res, 401, "UNAUTHENTICATED", "Authentication required");
      return;
    }

    try {
      const verifiedToken = await verifier.verifyAccessToken(match[1]);

      if (!verifiedToken || !uuidPattern.test(verifiedToken.accountId)) {
        authenticationError(res, 401, "UNAUTHENTICATED", "Authentication required");
        return;
      }

      const account = await accounts.findAuthorizationRecord(
        verifiedToken.accountId
      );

      if (!account) {
        authenticationError(res, 401, "UNAUTHENTICATED", "Authentication required");
        return;
      }

      const auth: AuthenticatedAccount = {
        accountId: account.id,
        roles: account.roles.map(({ role }) => role)
      };
      req.auth = auth;
      next();
    } catch (error) {
      next(error);
    }
  };
}
