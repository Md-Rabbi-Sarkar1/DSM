import { Router } from "express";
import { AccountRoleCode } from "../generated/prisma/enums.ts";
import type { AccountAuthorizationReader } from "../accounts/account.repository.js";
import type { AccessTokenVerifier } from "../auth/access-token-verifier.js";
import { authenticate } from "../auth/authenticate.js";
import { requireRole } from "../auth/require-role.js";
import { ApiError } from "../errors/api-error.js";
import type { BookingService } from "../bookings/booking.service.js";

export function createBookingRouter(
  accounts: AccountAuthorizationReader,
  bookings: BookingService,
  verifier?: AccessTokenVerifier
): Router {
  const router = Router();
  const auth = authenticate(verifier, accounts);
  const customerRole = requireRole(AccountRoleCode.CUSTOMER);

  router.post("/customer/bookings", auth, customerRole, async (req, res) => {
    if (!req.auth) {
      throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
    }

    res.status(201).json(
      await bookings.createIndividualBooking(req.auth.accountId, req.body)
    );
  });

  router.post("/customer/group-orders", auth, customerRole, async (req, res) => {
    if (!req.auth) {
      throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
    }

    res.status(201).json(
      await bookings.createGroupOrder(req.auth.accountId, req.body)
    );
  });

  router.post(
    "/customer/group-orders/:orderNumber/members",
    auth,
    customerRole,
    async (req, res) => {
      if (!req.auth) {
        throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
      }

      res.status(201).json(
        await bookings.joinGroupOrder(
          req.auth.accountId,
          req.params.orderNumber,
          req.body
        )
      );
    }
  );

  router.get("/customer/bookings", auth, customerRole, async (req, res) => {
    if (!req.auth) {
      throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
    }

    res.status(200).json(
      await bookings.listCustomerBookings(req.auth.accountId, {
        limit: req.query.limit,
        cursor: req.query.cursor
      })
    );
  });

  router.get(
    "/customer/bookings/:bookingId",
    auth,
    customerRole,
    async (req, res) => {
      if (!req.auth) {
        throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
      }

      res.status(200).json({
        booking: await bookings.getCustomerBooking(
          req.auth.accountId,
          req.params.bookingId
        )
      });
    }
  );

  router.delete(
    "/customer/bookings/:bookingId",
    auth,
    customerRole,
    async (req, res) => {
      if (!req.auth) {
        throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
      }

      res.status(200).json(
        await bookings.cancelCustomerBooking(
          req.auth.accountId,
          req.params.bookingId
        )
      );
    }
  );

  router.get("/customer/orders", auth, customerRole, async (req, res) => {
    if (!req.auth) {
      throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
    }

    res.status(200).json(
      await bookings.listCustomerOrders(req.auth.accountId, {
        limit: req.query.limit,
        cursor: req.query.cursor
      })
    );
  });

  router.get(
    "/customer/orders/:orderId",
    auth,
    customerRole,
    async (req, res) => {
      if (!req.auth) {
        throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
      }

      res.status(200).json({
        order: await bookings.getCustomerOrder(
          req.auth.accountId,
          req.params.orderId
        )
      });
    }
  );

  return router;
}
