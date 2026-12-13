import { AccountRoleCode } from "../generated/prisma/enums.ts";
import type { RequestHandler } from "express";

export function requireRole(
  ...requiredRoles: AccountRoleCode[]
): RequestHandler {
  return (req, res, next) => {
    if (!req.auth) {
      res.status(401).json({
        error: {
          code: "UNAUTHENTICATED",
          message: "Authentication required"
        }
      });
      return;
    }

    if (!requiredRoles.some((role) => req.auth?.roles.includes(role))) {
      res.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "You do not have permission to access this resource"
        }
      });
      return;
    }

    next();
  };
}
