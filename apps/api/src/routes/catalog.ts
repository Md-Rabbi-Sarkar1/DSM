import { Router } from "express";
import { AccountRoleCode } from "../generated/prisma/enums.ts";
import type { AccountAuthorizationReader } from "../accounts/account.repository.js";
import type { AccessTokenVerifier } from "../auth/access-token-verifier.js";
import { authenticate } from "../auth/authenticate.js";
import { requireRole } from "../auth/require-role.js";
import { ApiError } from "../errors/api-error.js";
import type { CatalogService } from "../catalog/catalog.service.js";

export function createCatalogRouter(
  accounts: AccountAuthorizationReader,
  catalog: CatalogService,
  verifier?: AccessTokenVerifier
): Router {
  const router = Router();
  const auth = authenticate(verifier, accounts);

  router.get(
    "/product-types",
    auth,
    requireRole(AccountRoleCode.ADMIN, AccountRoleCode.SELLER),
    async (_req, res) => {
      res.status(200).json({ productTypes: await catalog.listProductTypes() });
    }
  );

  router.get(
    "/admin/product-types",
    auth,
    requireRole(AccountRoleCode.ADMIN),
    async (_req, res) => {
      res.status(200).json({ productTypes: await catalog.listProductTypes() });
    }
  );

  router.post(
    "/admin/product-types",
    auth,
    requireRole(AccountRoleCode.ADMIN),
    async (req, res) => {
      const productType = await catalog.createProductType(req.body);
      res.status(201).json({ productType });
    }
  );

  router.post(
    "/seller/offers",
    auth,
    requireRole(AccountRoleCode.SELLER),
    async (req, res) => {
      if (!req.auth) {
        throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
      }

      const offer = await catalog.createOffer(req.auth.accountId, req.body);
      res.status(201).json({ offer });
    }
  );

  router.get(
    "/seller/offers",
    auth,
    requireRole(AccountRoleCode.SELLER),
    async (req, res) => {
      if (!req.auth) {
        throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
      }

      res.status(200).json(
        await catalog.listSellerOffers(req.auth.accountId, {
          limit: req.query.limit,
          cursor: req.query.cursor
        })
      );
    }
  );

  router.get(
    "/seller/offers/:offerId",
    auth,
    requireRole(AccountRoleCode.SELLER),
    async (req, res) => {
      if (!req.auth) {
        throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
      }

      res.status(200).json({
        offer: await catalog.getSellerOffer(req.auth.accountId, req.params.offerId)
      });
    }
  );

  router.post(
    "/seller/offers/:offerId/publish",
    auth,
    requireRole(AccountRoleCode.SELLER),
    async (req, res) => {
      if (!req.auth) {
        throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
      }

      res.status(200).json(
        await catalog.publishSellerOffer(req.auth.accountId, req.params.offerId)
      );
    }
  );

  router.get("/offers", async (req, res) => {
    res.status(200).json(
      await catalog.listPublicOffers({
        limit: req.query.limit,
        cursor: req.query.cursor
      })
    );
  });

  router.get("/offers/:offerId", async (req, res) => {
    res.status(200).json({
      offer: await catalog.getPublicOffer(req.params.offerId)
    });
  });

  return router;
}
