import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import type { Express } from "express";
import { AccountRepository } from "../src/accounts/account.repository.js";
import type { AccessTokenVerifier } from "../src/auth/access-token-verifier.js";
import { AccountRoleCode, PurchaseMode } from "../src/generated/prisma/enums.ts";
import { BookingRepository } from "../src/bookings/booking.repository.js";
import {
  disconnectPrismaClient,
  getPrismaClient
} from "../src/database/client.js";
import { createApp } from "../src/app.js";

async function withServer(
  application: Express,
  run: (baseUrl: string) => Promise<void>
): Promise<void> {
  const server = createServer(application);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  const address = server.address();
  assert.ok(address && typeof address !== "string");

  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
  }
}

function testMobileNumber(): string {
  return `+8801${randomUUID().replaceAll("-", "").slice(0, 9)}`;
}

const databaseTest = process.env.DATABASE_URL ? test : test.skip;

databaseTest("booking and Group Buying reserve stock atomically and enforce ownership", async () => {
  const prisma = getPrismaClient();
  const accounts = new AccountRepository(() => prisma);
  const accountIds: string[] = [];
  const productTypeIds: string[] = [];
  const productOfferIds: string[] = [];
  const customerOrderIds: string[] = [];
  const shipmentIds: string[] = [];
  const tokenAccounts = new Map<string, string>();

  try {
    await prisma.$connect();

    const admin = await accounts.createCustomerAccount({
      fullName: "Booking Test Admin",
      mobileNumber: testMobileNumber(),
      mobileVerifiedAt: new Date()
    });
    accountIds.push(admin.id);

    const seller = await accounts.createSellerRegistration({
      fullName: "Booking Test Seller",
      mobileNumber: testMobileNumber(),
      mobileVerifiedAt: new Date(),
      nationalId: `TEST-${randomUUID().replaceAll("-", "").slice(0, 20)}`,
      businessInformation: "Booking integration test seller"
    });
    accountIds.push(seller.id);
    await prisma.sellerProfile.update({
      where: { accountId: seller.id },
      data: {
        approvalStatus: "APPROVED",
        approvedAt: new Date(),
        approvedByAccountId: admin.id
      }
    });

    const agent = await accounts.createCustomerAccount({
      fullName: "Booking Test Agent",
      mobileNumber: testMobileNumber(),
      mobileVerifiedAt: new Date()
    });
    accountIds.push(agent.id);
    await accounts.assignRole(agent.id, AccountRoleCode.AGENT);
    await prisma.accountRole.delete({
      where: {
        accountId_role: {
          accountId: agent.id,
          role: AccountRoleCode.CUSTOMER
        }
      }
    });
    await prisma.agentProfile.create({ data: { accountId: agent.id } });

    const customers = await Promise.all(
      ["Alpha", "Bravo", "Charlie", "Delta"].map((name) =>
        accounts.createCustomerAccount({
          fullName: `Booking Customer ${name}`,
          mobileNumber: testMobileNumber(),
          mobileVerifiedAt: new Date()
        })
      )
    );
    accountIds.push(...customers.map(({ id }) => id));

    const productType = await prisma.productType.create({
      data: {
        code: `booking-test-${randomUUID()}`,
        name: "Booking Test Type"
      }
    });
    productTypeIds.push(productType.id);

    const createOffer = async (input: {
      quantityPerSeat?: string;
      stock?: string;
      minimumSeats?: number;
      maximumSeats?: number;
      closesAt?: Date;
      reservedStock?: string;
    } = {}) => {
      const offer = await prisma.productOffer.create({
        data: {
          sellerAccountId: seller.id,
          collectionAgentAccountId: agent.id,
          productTypeId: productType.id,
          productName: "Booking Test Product",
          unit: "kg",
          quantityPerSeat: input.quantityPerSeat ?? "2.000000",
          pricePerSeat: "100.0000",
          currencyCode: "BDT",
          minimumSeats: input.minimumSeats ?? 1,
          maximumSeats: input.maximumSeats ?? 100,
          openingStockQuantity: input.stock ?? "100.000000",
          reservedStock: input.reservedStock ?? "0.000000",
          availableStock: input.stock ?? "100.000000",
          offerClosesAt:
            input.closesAt ?? new Date(Date.now() + 60 * 60 * 1000),
          paymentDeadlineAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
          productHandoverAt: new Date(Date.now() + 3 * 60 * 60 * 1000),
          status: "PUBLISHED"
        }
      });
      productOfferIds.push(offer.id);
      return offer;
    };

    const standardOffer = await createOffer({ minimumSeats: 50 });
    const insufficientOffer = await createOffer({
      quantityPerSeat: "2.000000",
      stock: "1.000000"
    });
    const maximumSeatsOffer = await createOffer({
      quantityPerSeat: "1.000000",
      maximumSeats: 1
    });
    const closedOffer = await createOffer({
      closesAt: new Date(Date.now() - 1000)
    });
    const expiringOffer = await createOffer({
      quantityPerSeat: "2.000000",
      stock: "20.000000"
    });
    const concurrentOffer = await createOffer({
      quantityPerSeat: "1.000000",
      stock: "1.000000",
      maximumSeats: 10
    });
    const rollbackOffer = await createOffer({
      quantityPerSeat: "1.000000",
      stock: "1.000000",
      reservedStock: "99999999999999.999999"
    });

    customers.forEach((customer, index) => {
      tokenAccounts.set(`booking-customer-${index}`, customer.id);
    });
    tokenAccounts.set("booking-agent", agent.id);

    const verifier: AccessTokenVerifier = {
      async verifyAccessToken(token) {
        const accountId = tokenAccounts.get(token);
        return accountId ? { accountId } : null;
      }
    };

    const bookingRequest = (
      baseUrl: string,
      token: string,
      productOfferId: string,
      seatCount: number
    ) =>
      fetch(`${baseUrl}/api/v1/customer/bookings`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json"
        },
        body: JSON.stringify({
          productOfferId,
          destinationAgentAccountId: agent.id,
          seatCount
        })
      });

    await withServer(createApp({ accessTokenVerifier: verifier }), async (baseUrl) => {
      const nonCustomerBooking = await fetch(
        `${baseUrl}/api/v1/customer/bookings`,
        {
          method: "POST",
          headers: {
            authorization: "Bearer booking-agent",
            "content-type": "application/json"
          },
          body: JSON.stringify({
            productOfferId: standardOffer.id,
            destinationAgentAccountId: agent.id,
            seatCount: 1
          })
        }
      );
      assert.equal(nonCustomerBooking.status, 403);

      const individualResponse = await bookingRequest(
        baseUrl,
        "booking-customer-0",
        standardOffer.id,
        2
      );
      assert.equal(individualResponse.status, 201);
      const individual = await individualResponse.json();
      customerOrderIds.push(individual.order.id);
      assert.equal(individual.order.purchaseMode, PurchaseMode.INDIVIDUAL);
      assert.equal(individual.booking.seatCount, 2);
      assert.equal(individual.booking.customerOrderId, individual.order.id);
      assert.equal(individual.order.bookings.length, 1);
      assert.equal(individual.order.bookings[0].customerAccountId, customers[0].id);
      const ownBooking = await fetch(
        `${baseUrl}/api/v1/customer/bookings/${individual.booking.id}`,
        { headers: { authorization: "Bearer booking-customer-0" } }
      );
      assert.equal(ownBooking.status, 200);
      const ownOrder = await fetch(
        `${baseUrl}/api/v1/customer/orders/${individual.order.id}`,
        { headers: { authorization: "Bearer booking-customer-0" } }
      );
      assert.equal(ownOrder.status, 200);

      const stockAfterIndividual = await prisma.productOffer.findUniqueOrThrow({
        where: { id: standardOffer.id },
        select: { availableStock: true, reservedStock: true }
      });
      assert.equal(stockAfterIndividual.availableStock.toString(), "96");
      assert.equal(stockAfterIndividual.reservedStock.toString(), "4");

      const unauthorizedBooking = await fetch(
        `${baseUrl}/api/v1/customer/bookings/${individual.booking.id}`,
        { headers: { authorization: "Bearer booking-customer-1" } }
      );
      assert.equal(unauthorizedBooking.status, 404);
      const unauthorizedOrder = await fetch(
        `${baseUrl}/api/v1/customer/orders/${individual.order.id}`,
        { headers: { authorization: "Bearer booking-customer-1" } }
      );
      assert.equal(unauthorizedOrder.status, 404);

      const groupCreate = await fetch(
        `${baseUrl}/api/v1/customer/group-orders`,
        {
          method: "POST",
          headers: {
            authorization: "Bearer booking-customer-0",
            "content-type": "application/json"
          },
          body: JSON.stringify({
            productOfferId: standardOffer.id,
            destinationAgentAccountId: agent.id,
            seatCount: 1
          })
        }
      );
      assert.equal(groupCreate.status, 201);
      const group = await groupCreate.json();
      customerOrderIds.push(group.order.id);
      assert.equal(group.order.purchaseMode, PurchaseMode.GROUP);
      assert.equal(group.order.bookings.length, 1);

      const joinGroup = await fetch(
        `${baseUrl}/api/v1/customer/group-orders/${group.order.orderNumber}/members`,
        {
          method: "POST",
          headers: {
            authorization: "Bearer booking-customer-1",
            "content-type": "application/json"
          },
          body: JSON.stringify({
            productOfferId: standardOffer.id,
            destinationAgentAccountId: agent.id,
            seatCount: 3
          })
        }
      );
      assert.equal(joinGroup.status, 201);
      const joined = await joinGroup.json();
      assert.equal(joined.order.id, group.order.id);
      assert.equal(joined.booking.customerOrderId, group.order.id);
      assert.deepEqual(
        joined.order.bookings.map(
          (booking: { customerAccountId: string; seatCount: number }) => [
            booking.customerAccountId,
            booking.seatCount
          ]
        ),
        [
          [customers[0].id, 1],
          [customers[1].id, 3]
        ]
      );

      const duplicateJoin = await fetch(
        `${baseUrl}/api/v1/customer/group-orders/${group.order.orderNumber}/members`,
        {
          method: "POST",
          headers: {
            authorization: "Bearer booking-customer-1",
            "content-type": "application/json"
          },
          body: JSON.stringify({
            productOfferId: standardOffer.id,
            destinationAgentAccountId: agent.id,
            seatCount: 1
          })
        }
      );
      assert.equal(duplicateJoin.status, 409);

      const groupOrderForMember = await fetch(
        `${baseUrl}/api/v1/customer/orders/${group.order.id}`,
        { headers: { authorization: "Bearer booking-customer-1" } }
      );
      assert.equal(groupOrderForMember.status, 200);
      assert.equal(
        (await groupOrderForMember.json()).order.bookings.length,
        2
      );
      const groupOrderForNonMember = await fetch(
        `${baseUrl}/api/v1/customer/orders/${group.order.id}`,
        { headers: { authorization: "Bearer booking-customer-2" } }
      );
      assert.equal(groupOrderForNonMember.status, 404);

      const ownBookingList = await fetch(
        `${baseUrl}/api/v1/customer/bookings`,
        { headers: { authorization: "Bearer booking-customer-1" } }
      );
      assert.equal(ownBookingList.status, 200);
      const customerBookings = (await ownBookingList.json()).bookings;
      assert.ok(
        customerBookings.some(
          (booking: { customerOrderId: string }) =>
            booking.customerOrderId === group.order.id
        )
      );
      assert.ok(
        customerBookings.every(
          (booking: { customerAccountId: string }) =>
            booking.customerAccountId === customers[1].id
        )
      );

      const closedResponse = await bookingRequest(
        baseUrl,
        "booking-customer-2",
        closedOffer.id,
        1
      );
      assert.equal(closedResponse.status, 409);
      assert.equal((await closedResponse.json()).error.code, "OFFER_CLOSED");

      const expiryBookingResponse = await bookingRequest(
        baseUrl,
        "booking-customer-2",
        expiringOffer.id,
        2
      );
      assert.equal(expiryBookingResponse.status, 201);
      const expiryBooking = await expiryBookingResponse.json();
      customerOrderIds.push(expiryBooking.order.id);
      await prisma.productOffer.update({
        where: { id: expiringOffer.id },
        data: { offerClosesAt: new Date(Date.now() - 1000) }
      });
      const expiredOffers = await new BookingRepository(
        () => prisma
      ).expireClosedOffers();
      assert.ok(expiredOffers >= 1);
      const expiredOffer = await prisma.productOffer.findUniqueOrThrow({
        where: { id: expiringOffer.id },
        select: { status: true, availableStock: true, reservedStock: true }
      });
      assert.equal(expiredOffer.status, "EXPIRED");
      assert.equal(expiredOffer.availableStock.toString(), "20");
      assert.equal(expiredOffer.reservedStock.toString(), "0");
      const expiredBooking = await prisma.seatBooking.findUniqueOrThrow({
        where: { id: expiryBooking.booking.id },
        select: { status: true }
      });
      assert.equal(expiredBooking.status, "CANCELLED");

      const insufficientResponse = await bookingRequest(
        baseUrl,
        "booking-customer-2",
        insufficientOffer.id,
        1
      );
      assert.equal(insufficientResponse.status, 409);
      assert.equal(
        (await insufficientResponse.json()).error.code,
        "INSUFFICIENT_STOCK"
      );

      const maxSeatBooking = await bookingRequest(
        baseUrl,
        "booking-customer-2",
        maximumSeatsOffer.id,
        1
      );
      assert.equal(maxSeatBooking.status, 201);
      const maxSeatBookingBody = await maxSeatBooking.json();
      customerOrderIds.push(maxSeatBookingBody.order.id);
      const overMaximum = await bookingRequest(
        baseUrl,
        "booking-customer-3",
        maximumSeatsOffer.id,
        1
      );
      assert.equal(overMaximum.status, 409);
      assert.equal(
        (await overMaximum.json()).error.code,
        "MAXIMUM_SEATS_EXCEEDED"
      );

      const shipment = await prisma.shipment.create({
        data: {
          shipmentNumber: randomUUID(),
          productOfferId: maximumSeatsOffer.id,
          agent1AccountId: agent.id,
          agent2AccountId: agent.id,
          totalQuantity: "1.000000"
        }
      });
      shipmentIds.push(shipment.id);
      await prisma.shipmentOrderAllocation.create({
        data: {
          shipmentId: shipment.id,
          customerOrderId: maxSeatBookingBody.order.id,
          quantity: "1.000000",
          collectedQuantity: "1.000000",
          collectedAt: new Date()
        }
      });
      const collectedCancellation = await fetch(
        `${baseUrl}/api/v1/customer/bookings/${maxSeatBookingBody.booking.id}`,
        {
          method: "DELETE",
          headers: { authorization: "Bearer booking-customer-2" }
        }
      );
      assert.equal(collectedCancellation.status, 409);
      assert.equal(
        (await collectedCancellation.json()).error.code,
        "PRODUCT_ALREADY_COLLECTED"
      );

      const concurrent = await Promise.all([
        bookingRequest(baseUrl, "booking-customer-2", concurrentOffer.id, 1),
        bookingRequest(baseUrl, "booking-customer-3", concurrentOffer.id, 1)
      ]);
      assert.deepEqual(
        concurrent.map(({ status }) => status).sort(),
        [201, 409]
      );
      const concurrentState = await prisma.productOffer.findUniqueOrThrow({
        where: { id: concurrentOffer.id },
        select: { availableStock: true, reservedStock: true }
      });
      assert.equal(concurrentState.availableStock.toString(), "0");
      assert.equal(concurrentState.reservedStock.toString(), "1");
      const concurrentBookings = await prisma.seatBooking.findMany({
        where: { productOfferId: concurrentOffer.id },
        select: { customerOrderId: true }
      });
      assert.equal(concurrentBookings.length, 1);
      customerOrderIds.push(
        ...concurrentBookings
          .map(({ customerOrderId }) => customerOrderId)
          .filter((id): id is string => id !== null)
      );

      const rollbackBefore = await prisma.productOffer.findUniqueOrThrow({
        where: { id: rollbackOffer.id },
        select: { availableStock: true, reservedStock: true }
      });
      const ordersBeforeRollback = new Set(
        (
          await prisma.customerOrder.findMany({
            select: { id: true }
          })
        ).map(({ id }) => id)
      );
      const rollbackResponse = await bookingRequest(
        baseUrl,
        "booking-customer-3",
        rollbackOffer.id,
        1
      );
      assert.equal(rollbackResponse.status, 409);
      assert.equal(
        (await rollbackResponse.json()).error.code,
        "STOCK_RESERVATION_FAILED"
      );
      const rollbackAfter = await prisma.productOffer.findUniqueOrThrow({
        where: { id: rollbackOffer.id },
        select: { availableStock: true, reservedStock: true }
      });
      assert.equal(
        rollbackAfter.availableStock.toString(),
        rollbackBefore.availableStock.toString()
      );
      assert.equal(
        rollbackAfter.reservedStock.toString(),
        rollbackBefore.reservedStock.toString()
      );
      assert.equal(
        await prisma.seatBooking.count({
          where: { productOfferId: rollbackOffer.id }
        }),
        0
      );
      const ordersAfterRollback = await prisma.customerOrder.findMany({
        select: { id: true }
      });
      assert.ok(
        ordersAfterRollback.every(({ id }) => ordersBeforeRollback.has(id))
      );

      const individualCancellation = await fetch(
        `${baseUrl}/api/v1/customer/bookings/${individual.booking.id}`,
        {
          method: "DELETE",
          headers: { authorization: "Bearer booking-customer-0" }
        }
      );
      assert.equal(individualCancellation.status, 200);
      const cancelled = await individualCancellation.json();
      assert.equal(cancelled.booking.status, "CANCELLED");
      assert.equal(cancelled.alreadyCancelled, false);
      const restoredStock = await prisma.productOffer.findUniqueOrThrow({
        where: { id: standardOffer.id },
        select: { availableStock: true, reservedStock: true }
      });
      assert.equal(restoredStock.availableStock.toString(), "92");
      assert.equal(restoredStock.reservedStock.toString(), "8");

      const repeatedCancellation = await fetch(
        `${baseUrl}/api/v1/customer/bookings/${individual.booking.id}`,
        {
          method: "DELETE",
          headers: { authorization: "Bearer booking-customer-0" }
        }
      );
      assert.equal((await repeatedCancellation.json()).alreadyCancelled, true);
      const stockAfterRepeatedCancellation =
        await prisma.productOffer.findUniqueOrThrow({
          where: { id: standardOffer.id },
          select: { availableStock: true, reservedStock: true }
        });
      assert.equal(stockAfterRepeatedCancellation.availableStock.toString(), "92");
      assert.equal(stockAfterRepeatedCancellation.reservedStock.toString(), "8");

      const confirmedBookingResponse = await bookingRequest(
        baseUrl,
        "booking-customer-2",
        standardOffer.id,
        1
      );
      assert.equal(confirmedBookingResponse.status, 201);
      const confirmedBooking = await confirmedBookingResponse.json();
      customerOrderIds.push(confirmedBooking.order.id);
      await prisma.customerOrder.update({
        where: { id: confirmedBooking.order.id },
        data: { status: "CONFIRMED" }
      });
      const confirmedStock = await prisma.productOffer.findUniqueOrThrow({
        where: { id: standardOffer.id },
        select: { availableStock: true, reservedStock: true }
      });
      const confirmedCancellation = await fetch(
        `${baseUrl}/api/v1/customer/bookings/${confirmedBooking.booking.id}`,
        {
          method: "DELETE",
          headers: { authorization: "Bearer booking-customer-2" }
        }
      );
      assert.equal(confirmedCancellation.status, 409);
      assert.equal(
        (await confirmedCancellation.json()).error.code,
        "BOOKING_ALREADY_CONFIRMED"
      );
      const stockAfterRejectedCancellation =
        await prisma.productOffer.findUniqueOrThrow({
          where: { id: standardOffer.id },
          select: { availableStock: true, reservedStock: true }
        });
      assert.equal(
        stockAfterRejectedCancellation.availableStock.toString(),
        confirmedStock.availableStock.toString()
      );
      assert.equal(
        stockAfterRejectedCancellation.reservedStock.toString(),
        confirmedStock.reservedStock.toString()
      );
    });
  } finally {
    try {
      if (shipmentIds.length > 0) {
        await prisma.shipmentOrderAllocation.deleteMany({
          where: { shipmentId: { in: shipmentIds } }
        });
        await prisma.shipment.deleteMany({
          where: { id: { in: shipmentIds } }
        });
      }
      if (productOfferIds.length > 0) {
        await prisma.seatBooking.deleteMany({
          where: { productOfferId: { in: productOfferIds } }
        });
      }
      if (customerOrderIds.length > 0) {
        await prisma.orderCharge.deleteMany({
          where: { customerOrderId: { in: customerOrderIds } }
        });
        await prisma.orderIssue.deleteMany({
          where: { customerOrderId: { in: customerOrderIds } }
        });
        await prisma.customerOrder.deleteMany({
          where: { id: { in: customerOrderIds } }
        });
      }
      if (productOfferIds.length > 0) {
        await prisma.productOffer.deleteMany({
          where: { id: { in: productOfferIds } }
        });
      }
      if (productTypeIds.length > 0) {
        await prisma.productType.deleteMany({
          where: { id: { in: productTypeIds } }
        });
      }
      if (accountIds.length > 0) {
        await prisma.agentProfile.deleteMany({
          where: { accountId: { in: accountIds } }
        });
        await prisma.sellerProfile.deleteMany({
          where: { accountId: { in: accountIds } }
        });
        await prisma.accountRole.deleteMany({
          where: { accountId: { in: accountIds } }
        });
        await prisma.account.deleteMany({
          where: { id: { in: accountIds } }
        });
      }
    } finally {
      await disconnectPrismaClient();
    }
  }
});
