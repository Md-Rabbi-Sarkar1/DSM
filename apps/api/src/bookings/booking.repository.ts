import { randomUUID } from "node:crypto";
import { AccountRoleCode, PurchaseMode } from "../generated/prisma/enums.ts";
import { Prisma } from "../generated/prisma/client.ts";
import type { PrismaClient } from "../generated/prisma/client.ts";
import { ApiError } from "../errors/api-error.js";

const bookingSelect = {
  id: true,
  productOfferId: true,
  customerAccountId: true,
  customerOrderId: true,
  destinationAgentAccountId: true,
  seatCount: true,
  productNameSnapshot: true,
  quantityPerSeatSnapshot: true,
  unitPriceSnapshot: true,
  currencyCode: true,
  status: true,
  bookedAt: true,
  createdAt: true,
  destinationAgent: {
    select: {
      account: {
        select: {
          fullName: true
        }
      },
      operatingArea: true,
      collectionPointName: true,
      collectionPointAddress: true,
      collectionPointDivision: true,
      collectionPointDistrict: true,
      collectionPointUpazila: true,
      collectionPointLocality: true
    }
  },
  productOffer: {
    select: {
      productName: true,
      productType: {
        select: {
          id: true,
          name: true,
          deliveryChargeAmount: true,
          deliveryChargeCurrency: true
        }
      }
    }
  },
  customerOrder: {
    select: {
      id: true,
      orderNumber: true,
      purchaseMode: true,
      status: true,
      createdAt: true
    }
  }
} satisfies Prisma.SeatBookingSelect;

const orderSelect = {
  id: true,
  orderNumber: true,
  purchaseMode: true,
  status: true,
  createdAt: true,
  bookings: {
    select: {
      id: true,
      productOfferId: true,
      customerAccountId: true,
      seatCount: true,
      productNameSnapshot: true,
      quantityPerSeatSnapshot: true,
      unitPriceSnapshot: true,
      currencyCode: true,
      status: true,
      bookedAt: true,
      customer: {
        select: {
          fullName: true
        }
      }
    },
    orderBy: [{ bookedAt: "asc" }, { id: "asc" }]
  }
} satisfies Prisma.CustomerOrderSelect;

export type BookingView = Prisma.SeatBookingGetPayload<{
  select: typeof bookingSelect;
}>;
export type CustomerOrderView = Prisma.CustomerOrderGetPayload<{
  select: typeof orderSelect;
}>;

export interface BookingInput {
  customerAccountId: string;
  productOfferId: string;
  destinationAgentAccountId: string;
  seatCount: number;
}

export interface BookingPage {
  limit: number;
  cursor?: string;
}

export class BookingRepository {
  constructor(private readonly getPrismaClient: () => PrismaClient) {}

  async expireClosedOffers(): Promise<number> {
    const now = new Date();
    const expiredCandidates = await this.getPrismaClient().productOffer.findMany({
      where: {
        status: "PUBLISHED",
        offerClosesAt: { lte: now }
      },
      select: { id: true },
      orderBy: [{ offerClosesAt: "asc" }, { id: "asc" }],
      take: 100
    });

    let expiredCount = 0;
    for (const { id } of expiredCandidates) {
      if (await this.expireClosedOffer(id, now)) {
        expiredCount += 1;
      }
    }

    return expiredCount;
  }

  async createIndividualBooking(input: BookingInput): Promise<{
    order: CustomerOrderView;
    booking: BookingView;
  }> {
    return this.createOrderWithBooking(input, PurchaseMode.INDIVIDUAL);
  }

  createGroupOrder(input: BookingInput): Promise<{
    order: CustomerOrderView;
    booking: BookingView;
  }> {
    return this.createOrderWithBooking(input, PurchaseMode.GROUP);
  }

  private async createOrderWithBooking(
    input: BookingInput,
    purchaseMode: PurchaseMode
  ): Promise<{ order: CustomerOrderView; booking: BookingView }> {
    return this.getPrismaClient().$transaction(async (transaction) => {
      const offer = await this.lockAndValidateOffer(
        transaction,
        input.productOfferId
      );
      await this.validateDestinationAgent(
        transaction,
        input.destinationAgentAccountId
      );
      await this.validateSeatCapacity(
        transaction,
        offer,
        input.seatCount
      );

      const order = await transaction.customerOrder.create({
        data: {
          orderNumber: randomUUID(),
          purchaseMode
        },
        select: { id: true }
      });

      const booking = await transaction.seatBooking.create({
        data: this.bookingData(input, order.id, offer),
        select: { id: true }
      });
      await this.reserveStock(transaction, offer, input.seatCount);

      return {
        order: await transaction.customerOrder.findUniqueOrThrow({
          where: { id: order.id },
          select: orderSelect
        }),
        booking: await transaction.seatBooking.findUniqueOrThrow({
          where: { id: booking.id },
          select: bookingSelect
        })
      };
    });
  }

  async joinGroupOrder(
    orderNumber: string,
    input: BookingInput
  ): Promise<{ order: CustomerOrderView; booking: BookingView }> {
    return this.getPrismaClient().$transaction(async (transaction) => {
      const offer = await this.lockAndValidateOffer(
        transaction,
        input.productOfferId
      );
      const order = await transaction.customerOrder.findUnique({
        where: { orderNumber },
        select: {
          id: true,
          purchaseMode: true,
          status: true,
          bookings: {
            select: {
              productOfferId: true,
              status: true
            }
          }
        }
      });

      if (!order || order.purchaseMode !== PurchaseMode.GROUP) {
        throw new ApiError(404, "GROUP_ORDER_NOT_FOUND", "Group Order not found");
      }

      if (order.status !== null) {
        throw new ApiError(
          409,
          "GROUP_ORDER_CLOSED",
          "The Group Order no longer accepts members"
        );
      }

      if (
        order.bookings.length === 0 ||
        order.bookings.some(
          (booking) => booking.productOfferId !== input.productOfferId
        ) ||
        order.bookings.some((booking) => booking.status === "CONFIRMED") ||
        !order.bookings.some(
          (booking) => booking.status !== "CANCELLED"
        )
      ) {
        throw new ApiError(
          409,
          "GROUP_ORDER_NOT_JOINABLE",
          "The Group Order cannot accept bookings for this Offer"
        );
      }

      const existingMembership = await transaction.seatBooking.findFirst({
        where: {
          customerOrderId: order.id,
          customerAccountId: input.customerAccountId
        },
        select: { id: true }
      });
      if (existingMembership) {
        throw new ApiError(
          409,
          "ALREADY_A_GROUP_MEMBER",
          "This Customer already has a booking in the Group Order"
        );
      }

      await this.validateDestinationAgent(
        transaction,
        input.destinationAgentAccountId
      );
      await this.validateSeatCapacity(
        transaction,
        offer,
        input.seatCount
      );

      const booking = await transaction.seatBooking.create({
        data: this.bookingData(input, order.id, offer),
        select: { id: true }
      });
      await this.reserveStock(transaction, offer, input.seatCount);

      return {
        order: await transaction.customerOrder.findUniqueOrThrow({
          where: { id: order.id },
          select: orderSelect
        }),
        booking: await transaction.seatBooking.findUniqueOrThrow({
          where: { id: booking.id },
          select: bookingSelect
        })
      };
    });
  }

  async listCustomerBookings(
    customerAccountId: string,
    page: BookingPage
  ): Promise<{ bookings: BookingView[]; nextCursor: string | null }> {
    if (page.cursor) {
      const cursor = await this.getPrismaClient().seatBooking.findFirst({
        where: { id: page.cursor, customerAccountId },
        select: { id: true }
      });
      if (!cursor) {
        throw new ApiError(400, "INVALID_CURSOR", "cursor is not valid");
      }
    }

    const bookings = await this.getPrismaClient().seatBooking.findMany({
      where: { customerAccountId },
      select: bookingSelect,
      orderBy: [{ bookedAt: "desc" }, { id: "desc" }],
      take: page.limit + 1,
      ...(page.cursor ? { cursor: { id: page.cursor }, skip: 1 } : {})
    });
    const hasNextPage = bookings.length > page.limit;
    const result = hasNextPage
      ? bookings.slice(0, page.limit)
      : bookings;

    return {
      bookings: result,
      nextCursor: hasNextPage ? (result.at(-1)?.id ?? null) : null
    };
  }

  findCustomerBooking(
    customerAccountId: string,
    bookingId: string
  ): Promise<BookingView | null> {
    return this.getPrismaClient().seatBooking.findFirst({
      where: { id: bookingId, customerAccountId },
      select: bookingSelect
    });
  }

  async cancelCustomerBooking(
    customerAccountId: string,
    bookingId: string
  ): Promise<{ booking: BookingView; alreadyCancelled: boolean }> {
    const candidate = await this.getPrismaClient().seatBooking.findFirst({
      where: { id: bookingId, customerAccountId },
      select: { productOfferId: true }
    });
    if (!candidate) {
      throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found");
    }

    return this.getPrismaClient().$transaction(async (transaction) => {
      await this.lockOffer(transaction, candidate.productOfferId);

      const booking = await transaction.seatBooking.findFirst({
        where: { id: bookingId, customerAccountId },
        select: {
          id: true,
          status: true,
          seatCount: true,
          quantityPerSeatSnapshot: true,
          customerOrder: {
            select: {
              status: true,
              shipmentAllocations: {
                select: {
                  collectedAt: true,
                  receivedAt: true
                }
              }
            }
          }
        }
      });

      if (!booking) {
        throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found");
      }

      if (booking.status === "CANCELLED") {
        return {
          booking: await transaction.seatBooking.findUniqueOrThrow({
            where: { id: bookingId },
            select: bookingSelect
          }),
          alreadyCancelled: true
        };
      }

      if (
        booking.status === "CONFIRMED" ||
        booking.customerOrder?.status === "CONFIRMED"
      ) {
        throw new ApiError(
          409,
          "BOOKING_ALREADY_CONFIRMED",
          "Customer cancellation is not allowed after Seller confirmation"
        );
      }

      if (
        booking.status !== null ||
        (booking.customerOrder !== null &&
          booking.customerOrder.status !== null)
      ) {
        throw new ApiError(
          409,
          "BOOKING_NOT_CANCELLABLE",
          "The booking is not in a cancellable state"
        );
      }

      if (
        booking.customerOrder?.shipmentAllocations.some(
          (allocation) =>
            allocation.collectedAt !== null || allocation.receivedAt !== null
        )
      ) {
        throw new ApiError(
          409,
          "PRODUCT_ALREADY_COLLECTED",
          "Customer cancellation is not available after Agent collection"
        );
      }

      const quantity = booking.quantityPerSeatSnapshot.mul(booking.seatCount);
      const markedCancelled = await transaction.seatBooking.updateMany({
        where: {
          id: bookingId,
          customerAccountId,
          status: null
        },
        data: { status: "CANCELLED" }
      });
      if (markedCancelled.count !== 1) {
        throw new ApiError(
          409,
          "BOOKING_NOT_CANCELLABLE",
          "The booking changed and can no longer be cancelled"
        );
      }

      const released = await transaction.productOffer.updateMany({
        where: {
          id: candidate.productOfferId,
          reservedStock: { gte: quantity }
        },
        data: {
          availableStock: { increment: quantity },
          reservedStock: { decrement: quantity }
        }
      });
      if (released.count !== 1) {
        throw new ApiError(
          409,
          "STOCK_RESERVATION_INCONSISTENT",
          "The booking's reserved stock could not be released"
        );
      }

      return {
        booking: await transaction.seatBooking.findUniqueOrThrow({
          where: { id: bookingId },
          select: bookingSelect
        }),
        alreadyCancelled: false
      };
    });
  }

  async listCustomerOrders(
    customerAccountId: string,
    page: BookingPage
  ): Promise<{ orders: CustomerOrderView[]; nextCursor: string | null }> {
    if (page.cursor) {
      const cursor = await this.getPrismaClient().customerOrder.findFirst({
        where: {
          id: page.cursor,
          bookings: {
            some: { customerAccountId }
          }
        },
        select: { id: true }
      });
      if (!cursor) {
        throw new ApiError(400, "INVALID_CURSOR", "cursor is not valid");
      }
    }

    const orders = await this.getPrismaClient().customerOrder.findMany({
      where: {
        bookings: {
          some: { customerAccountId }
        }
      },
      select: orderSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: page.limit + 1,
      ...(page.cursor ? { cursor: { id: page.cursor }, skip: 1 } : {})
    });
    const hasNextPage = orders.length > page.limit;
    const result = hasNextPage ? orders.slice(0, page.limit) : orders;

    return {
      orders: result,
      nextCursor: hasNextPage ? (result.at(-1)?.id ?? null) : null
    };
  }

  findCustomerOrder(
    customerAccountId: string,
    orderId: string
  ): Promise<CustomerOrderView | null> {
    return this.getPrismaClient().customerOrder.findFirst({
      where: {
        id: orderId,
        bookings: {
          some: { customerAccountId }
        }
      },
      select: orderSelect
    });
  }

  private async lockAndValidateOffer(
    transaction: Prisma.TransactionClient,
    offerId: string
  ) {
    await this.lockOffer(transaction, offerId);
    const offer = await transaction.productOffer.findUnique({
      where: { id: offerId },
      select: {
        id: true,
        status: true,
        offerClosesAt: true,
        productName: true,
        quantityPerSeat: true,
        pricePerSeat: true,
        currencyCode: true,
        maximumSeats: true,
        availableStock: true
      }
    });

    if (!offer) {
      throw new ApiError(404, "OFFER_NOT_FOUND", "Offer not found");
    }
    if (offer.status !== "PUBLISHED") {
      throw new ApiError(
        409,
        "OFFER_NOT_AVAILABLE",
        "Only published Offers can be booked"
      );
    }
    if (offer.offerClosesAt <= new Date()) {
      throw new ApiError(409, "OFFER_CLOSED", "The Offer closing date has passed");
    }

    return offer;
  }

  private lockOffer(
    transaction: Prisma.TransactionClient,
    offerId: string
  ): Promise<Array<{ id: string }>> {
    return transaction.$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM product_offers
      WHERE id = ${offerId}::uuid
      FOR UPDATE
    `;
  }

  private async expireClosedOffer(
    offerId: string,
    now: Date
  ): Promise<boolean> {
    return this.getPrismaClient().$transaction(async (transaction) => {
      await this.lockOffer(transaction, offerId);
      const offer = await transaction.productOffer.findUnique({
        where: { id: offerId },
        select: {
          status: true,
          offerClosesAt: true
        }
      });

      if (
        !offer ||
        offer.status !== "PUBLISHED" ||
        offer.offerClosesAt > now
      ) {
        return false;
      }

      const activeBookings = await transaction.seatBooking.findMany({
        where: {
          productOfferId: offerId,
          OR: [{ status: null }, { status: { not: "CANCELLED" } }]
        },
        select: {
          id: true,
          status: true,
          seatCount: true,
          quantityPerSeatSnapshot: true,
          customerOrder: {
            select: { status: true }
          }
        }
      });

      if (
        activeBookings.some(
          (booking) =>
            booking.status === "CONFIRMED" ||
            booking.customerOrder?.status === "CONFIRMED"
        ) ||
        activeBookings.some(
          (booking) =>
            booking.status !== null ||
            (booking.customerOrder !== null &&
              booking.customerOrder.status !== null)
        )
      ) {
        return false;
      }

      let totalReserved: Prisma.Decimal | null = null;
      for (const booking of activeBookings) {
        const quantity = booking.quantityPerSeatSnapshot.mul(
          booking.seatCount
        );
        totalReserved = totalReserved
          ? totalReserved.add(quantity)
          : quantity;
      }

      if (activeBookings.length > 0) {
        const cancelled = await transaction.seatBooking.updateMany({
          where: {
            productOfferId: offerId,
            status: null,
            OR: [
              { customerOrderId: null },
              { customerOrder: { is: { status: null } } }
            ]
          },
          data: { status: "CANCELLED" }
        });
        if (cancelled.count !== activeBookings.length) {
          throw new ApiError(
            409,
            "OFFER_EXPIRY_RACE",
            "Offer bookings changed during expiry"
          );
        }
      }

      if (totalReserved) {
        const released = await transaction.productOffer.updateMany({
          where: {
            id: offerId,
            reservedStock: { gte: totalReserved }
          },
          data: {
            availableStock: { increment: totalReserved },
            reservedStock: { decrement: totalReserved }
          }
        });
        if (released.count !== 1) {
          throw new ApiError(
            409,
            "STOCK_RESERVATION_INCONSISTENT",
            "Expired bookings' reserved stock could not be released"
          );
        }
      }

      const markedExpired = await transaction.productOffer.updateMany({
        where: {
          id: offerId,
          status: "PUBLISHED",
          offerClosesAt: { lte: now }
        },
        data: { status: "EXPIRED" }
      });
      if (markedExpired.count !== 1) {
        throw new ApiError(
          409,
          "OFFER_EXPIRY_RACE",
          "Offer changed during expiry"
        );
      }

      return true;
    });
  }

  private async validateDestinationAgent(
    transaction: Prisma.TransactionClient,
    accountId: string
  ): Promise<void> {
    const agent = await transaction.agentProfile.findUnique({
      where: { accountId },
      select: {
        account: {
          select: {
            roles: {
              where: { role: AccountRoleCode.AGENT },
              select: { role: true }
            }
          }
        }
      }
    });

    if (!agent?.account.roles.length) {
      throw new ApiError(
        400,
        "INVALID_DESTINATION_AGENT",
        "The selected account is not a Destination Agent"
      );
    }
  }

  private async validateSeatCapacity(
    transaction: Prisma.TransactionClient,
    offer: {
      id: string;
      maximumSeats: number;
      availableStock: Prisma.Decimal;
      quantityPerSeat: Prisma.Decimal;
    },
    requestedSeats: number
  ): Promise<void> {
    const requestedQuantity = offer.quantityPerSeat.mul(requestedSeats);
    const bookingTotals = await transaction.seatBooking.aggregate({
      where: {
        productOfferId: offer.id,
        OR: [{ status: null }, { status: { not: "CANCELLED" } }]
      },
      _sum: { seatCount: true }
    });

    if ((bookingTotals._sum.seatCount ?? 0) + requestedSeats > offer.maximumSeats) {
      throw new ApiError(
        409,
        "MAXIMUM_SEATS_EXCEEDED",
        "The Offer maximum Seat count would be exceeded"
      );
    }
    if (offer.availableStock.lt(requestedQuantity)) {
      throw new ApiError(
        409,
        "INSUFFICIENT_STOCK",
        "The Offer does not have enough available stock"
      );
    }
  }

  private bookingData(
    input: BookingInput,
    customerOrderId: string,
    offer: {
      id: string;
      productName: string;
      quantityPerSeat: Prisma.Decimal;
      pricePerSeat: Prisma.Decimal;
      currencyCode: string;
    }
  ): Prisma.SeatBookingUncheckedCreateInput {
    return {
      productOfferId: offer.id,
      customerAccountId: input.customerAccountId,
      customerOrderId,
      destinationAgentAccountId: input.destinationAgentAccountId,
      seatCount: input.seatCount,
      productNameSnapshot: offer.productName,
      quantityPerSeatSnapshot: offer.quantityPerSeat,
      unitPriceSnapshot: offer.pricePerSeat,
      currencyCode: offer.currencyCode
    };
  }

  private async reserveStock(
    transaction: Prisma.TransactionClient,
    offer: {
      id: string;
      offerClosesAt: Date;
      quantityPerSeat: Prisma.Decimal;
    },
    seatCount: number
  ): Promise<void> {
    const quantity = offer.quantityPerSeat.mul(seatCount);

    const now = new Date();
    let updated: { count: number };
    try {
      updated = await transaction.productOffer.updateMany({
        where: {
          id: offer.id,
          status: "PUBLISHED",
          offerClosesAt: { gt: now },
          availableStock: { gte: quantity }
        },
        data: {
          availableStock: { decrement: quantity },
          reservedStock: { increment: quantity }
        }
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2020"
      ) {
        throw new ApiError(
          409,
          "STOCK_RESERVATION_FAILED",
          "Stock balances could not be updated safely"
        );
      }

      throw error;
    }

    if (updated.count !== 1) {
      throw new ApiError(
        409,
        offer.offerClosesAt <= now ? "OFFER_CLOSED" : "INSUFFICIENT_STOCK",
        offer.offerClosesAt <= now
          ? "The Offer closing date has passed"
          : "The Offer does not have enough available stock"
      );
    }
  }
}
