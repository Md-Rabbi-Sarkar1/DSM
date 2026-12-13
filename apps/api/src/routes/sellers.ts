import { Router } from "express";
import { AccountRoleCode } from "../generated/prisma/enums.ts";
import type { AccountAuthorizationReader } from "../accounts/account.repository.js";
import type { AccessTokenVerifier } from "../auth/access-token-verifier.js";
import { authenticate } from "../auth/authenticate.js";
import { requireRole } from "../auth/require-role.js";
import { ApiError } from "../errors/api-error.js";
import type { SellerService } from "../sellers/seller.service.js";

export function createSellerRouter(
  accounts: AccountAuthorizationReader,
  sellerService: SellerService,
  verifier?: AccessTokenVerifier
): Router {
  const router = Router();
  const auth = authenticate(verifier, accounts);

  router.get(
    "/sellers/me",
    auth,
    requireRole(AccountRoleCode.SELLER),
    async (req, res) => {
      if (!req.auth) {
        throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
      }

      res.status(200).json({
        seller: await sellerService.getOwnProfile(req.auth.accountId)
      });
    }
  );

  router.get(
    "/admin/sellers/pending",
    auth,
    requireRole(AccountRoleCode.ADMIN),
    async (req, res) => {
      res.status(200).json(
        await sellerService.listPending({
          limit: req.query.limit,
          cursor: req.query.cursor
        })
      );
    }
  );

  router.get(
    "/admin/sellers/:sellerAccountId",
    auth,
    requireRole(AccountRoleCode.ADMIN),
    async (req, res) => {
      res.status(200).json({
        seller: await sellerService.getAdminReview(req.params.sellerAccountId)
      });
    }
  );

  router.post(
    "/admin/sellers/:sellerAccountId/approve",
    auth,
    requireRole(AccountRoleCode.ADMIN),
    async (req, res) => {
      if (!req.auth) {
        throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
      }

      const result = await sellerService.approveSeller(
        req.params.sellerAccountId,
        req.auth.accountId
      );

      res.status(200).json({
        seller: {
          accountId: result.seller.accountId,
          approvalStatus: result.seller.approvalStatus,
          approvedAt: result.seller.approvedAt,
          approvedByAccountId: result.seller.approvedByAccountId
        },
        alreadyApproved: result.alreadyApproved
      });
    }
  );

  return router;
}
