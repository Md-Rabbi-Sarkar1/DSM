import { ApiError } from "../errors/api-error.js";
import type {
  BookingInput,
  BookingPage,
  BookingRepository
} from "./booking.repository.js";

const uuidPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const defaultPageSize = 50;
const maximumPageSize = 100;

function invalid(message: string): never {
  throw new ApiError(400, "VALIDATION_ERROR", message);
}

function bodyObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return invalid("Request body must be a JSON object");
  }

  return value as Record<string, unknown>;
}

function parseUuid(value: unknown, name: string): string {
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    return invalid(`${name} must be a valid UUID`);
  }

  return value.toLowerCase();
}

function parseSeatCount(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > 2_147_483_647
  ) {
    return invalid("seatCount must be a positive 32-bit integer");
  }

  return value;
}

function parseBookingInput(
  customerAccountId: string,
  value: unknown
): BookingInput {
  const body = bodyObject(value);
  return {
    customerAccountId: parseUuid(customerAccountId, "customerAccountId"),
    productOfferId: parseUuid(body.productOfferId, "productOfferId"),
    destinationAgentAccountId: parseUuid(
      body.destinationAgentAccountId,
      "destinationAgentAccountId"
    ),
    seatCount: parseSeatCount(body.seatCount)
  };
}

function parsePage(query: {
  limit?: unknown;
  cursor?: unknown;
}): BookingPage {
  let limit = defaultPageSize;
  if (query.limit !== undefined) {
    if (typeof query.limit !== "string" || !/^\d+$/.test(query.limit)) {
      return invalid("limit must be an integer");
    }

    limit = Number(query.limit);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > maximumPageSize) {
      return invalid(`limit must be between 1 and ${maximumPageSize}`);
    }
  }

  let cursor: string | undefined;
  if (query.cursor !== undefined) {
    cursor = parseUuid(query.cursor, "cursor");
  }

  return { limit, cursor };
}

export class BookingService {
  constructor(private readonly repository: BookingRepository) {}

  expireClosedOffers() {
    return this.repository.expireClosedOffers();
  }

  createIndividualBooking(customerAccountId: string, body: unknown) {
    return this.repository.createIndividualBooking(
      parseBookingInput(customerAccountId, body)
    );
  }

  createGroupOrder(customerAccountId: string, body: unknown) {
    return this.repository.createGroupOrder(
      parseBookingInput(customerAccountId, body)
    );
  }

  joinGroupOrder(
    customerAccountId: string,
    orderNumber: unknown,
    body: unknown
  ) {
    return this.repository.joinGroupOrder(
      parseUuid(orderNumber, "orderNumber"),
      parseBookingInput(customerAccountId, body)
    );
  }

  listCustomerBookings(
    customerAccountId: string,
    query: { limit?: unknown; cursor?: unknown }
  ) {
    return this.repository.listCustomerBookings(
      parseUuid(customerAccountId, "customerAccountId"),
      parsePage(query)
    );
  }

  async getCustomerBooking(customerAccountId: string, bookingId: unknown) {
    const booking = await this.repository.findCustomerBooking(
      parseUuid(customerAccountId, "customerAccountId"),
      parseUuid(bookingId, "bookingId")
    );

    if (!booking) {
      throw new ApiError(404, "BOOKING_NOT_FOUND", "Booking not found");
    }

    return booking;
  }

  cancelCustomerBooking(customerAccountId: string, bookingId: unknown) {
    return this.repository.cancelCustomerBooking(
      parseUuid(customerAccountId, "customerAccountId"),
      parseUuid(bookingId, "bookingId")
    );
  }

  listCustomerOrders(
    customerAccountId: string,
    query: { limit?: unknown; cursor?: unknown }
  ) {
    return this.repository.listCustomerOrders(
      parseUuid(customerAccountId, "customerAccountId"),
      parsePage(query)
    );
  }

  async getCustomerOrder(customerAccountId: string, orderId: unknown) {
    const order = await this.repository.findCustomerOrder(
      parseUuid(customerAccountId, "customerAccountId"),
      parseUuid(orderId, "orderId")
    );

    if (!order) {
      throw new ApiError(404, "ORDER_NOT_FOUND", "Order not found");
    }

    return order;
  }
}
