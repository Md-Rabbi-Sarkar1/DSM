import { ApiError } from "../errors/api-error.js";
import type {
  CatalogRepository,
  CursorPage,
  OfferInput,
  ProductTypeInput
} from "./catalog.repository.js";

const uuidPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const decimalPattern = /^\d{1,14}(?:\.\d{1,6})?$/;
const moneyPattern = /^\d{1,15}(?:\.\d{1,4})?$/;
const dateTimePattern =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-](\d{2}):(\d{2}))$/;
const defaultPageSize = 50;
const maximumPageSize = 100;

function invalid(message: string): never {
  throw new ApiError(400, "VALIDATION_ERROR", message);
}

function objectBody(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return invalid("Request body must be a JSON object");
  }

  return value as Record<string, unknown>;
}

function requiredString(
  body: Record<string, unknown>,
  field: string,
  maximumLength: number
): string {
  const value = body[field];
  if (typeof value !== "string" || !value.trim() || value.length > maximumLength) {
    return invalid(`${field} must be a non-empty string of at most ${maximumLength} characters`);
  }

  return value.trim();
}

function optionalString(
  body: Record<string, unknown>,
  field: string,
  maximumLength: number
): string | null {
  const value = body[field];
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string" || value.length > maximumLength) {
    return invalid(`${field} must be a string of at most ${maximumLength} characters`);
  }

  return value.trim() || null;
}

function uuid(value: unknown, field: string): string {
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    return invalid(`${field} must be a valid UUID`);
  }

  return value.toLowerCase();
}

function parsePage(input: { limit?: unknown; cursor?: unknown }): CursorPage {
  let limit = defaultPageSize;
  if (input.limit !== undefined) {
    if (typeof input.limit !== "string" || !/^\d+$/.test(input.limit)) {
      return invalid("limit must be an integer");
    }

    limit = Number(input.limit);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > maximumPageSize) {
      return invalid(`limit must be between 1 and ${maximumPageSize}`);
    }
  }

  let cursor: string | undefined;
  if (input.cursor !== undefined) {
    cursor = uuid(input.cursor, "cursor");
  }

  return { limit, cursor };
}

function decimal(
  body: Record<string, unknown>,
  field: string,
  pattern: RegExp,
  allowZero: boolean
): string {
  const value = body[field];
  if (typeof value !== "string" || !pattern.test(value)) {
    return invalid(`${field} must be a decimal string with supported precision`);
  }

  if (!allowZero && Number(value) <= 0) {
    return invalid(`${field} must be greater than zero`);
  }

  return value;
}

function positiveInteger(
  body: Record<string, unknown>,
  field: string
): number {
  const value = body[field];
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > 2_147_483_647
  ) {
    return invalid(`${field} must be a positive 32-bit integer`);
  }

  return value;
}

function dateTime(body: Record<string, unknown>, field: string): Date {
  const value = body[field];
  if (typeof value !== "string") {
    return invalid(`${field} must be an ISO 8601 date-time with a timezone`);
  }

  const match = dateTimePattern.exec(value);
  if (!match) {
    return invalid(`${field} must be an ISO 8601 date-time with a timezone`);
  }

  const [
    ,
    yearText,
    monthText,
    dayText,
    hourText,
    minuteText,
    secondText,
    offsetHourText,
    offsetMinuteText
  ] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const leapYear =
    year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31
  ][month - 1];
  if (
    month < 1 ||
    month > 12 ||
    !daysInMonth ||
    day < 1 ||
    day > daysInMonth ||
    hour > 23 ||
    minute > 59 ||
    second > 59 ||
    (offsetHourText !== undefined &&
      (Number(offsetHourText) > 23 || Number(offsetMinuteText) > 59))
  ) {
    return invalid(`${field} must be a valid date-time`);
  }

  const result = new Date(value);
  if (!Number.isFinite(result.getTime())) {
    return invalid(`${field} must be a valid date-time`);
  }

  return result;
}

function imageUrl(body: Record<string, unknown>): string {
  const value = requiredString(body, "imageReference", 2048);
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    return invalid("imageReference must be a valid HTTPS URL");
  }

  if (url.protocol !== "https:" || !url.hostname || url.username || url.password) {
    return invalid("imageReference must be an HTTPS URL without credentials");
  }

  return value;
}

function parseProductType(bodyValue: unknown): ProductTypeInput {
  const body = objectBody(bodyValue);
  const code = requiredString(body, "code", 64);
  const name = requiredString(body, "name", 120);
  const deliveryChargeAmount =
    body.deliveryChargeAmount === undefined ||
    body.deliveryChargeAmount === null ||
    body.deliveryChargeAmount === ""
      ? null
      : decimal(body, "deliveryChargeAmount", moneyPattern, true);
  const deliveryChargeCurrency =
    body.deliveryChargeCurrency === undefined ||
    body.deliveryChargeCurrency === null ||
    body.deliveryChargeCurrency === ""
      ? null
      : requiredString(body, "deliveryChargeCurrency", 3).toUpperCase();

  if (Boolean(deliveryChargeAmount) !== Boolean(deliveryChargeCurrency)) {
    return invalid(
      "deliveryChargeAmount and deliveryChargeCurrency must be provided together"
    );
  }

  if (
    deliveryChargeCurrency !== null &&
    !/^[A-Z]{3}$/.test(deliveryChargeCurrency)
  ) {
    return invalid("deliveryChargeCurrency must be a three-letter currency code");
  }

  return { code, name, deliveryChargeAmount, deliveryChargeCurrency };
}

function parseOffer(
  sellerAccountId: string,
  bodyValue: unknown
): OfferInput {
  const body = objectBody(bodyValue);
  const minimumSeats = positiveInteger(body, "minimumSeats");
  const maximumSeats = positiveInteger(body, "maximumSeats");
  if (minimumSeats > maximumSeats) {
    return invalid("minimumSeats cannot be greater than maximumSeats");
  }

  const currencyCode = requiredString(body, "currencyCode", 3).toUpperCase();
  if (!/^[A-Z]{3}$/.test(currencyCode)) {
    return invalid("currencyCode must be a three-letter currency code");
  }

  const productDescription = optionalString(body, "productDescription", 10000);
  return {
    sellerAccountId,
    collectionAgentAccountId: uuid(
      body.collectionAgentAccountId,
      "collectionAgentAccountId"
    ),
    productTypeId: uuid(body.productTypeId, "productTypeId"),
    productName: requiredString(body, "productName", 200),
    productDescription,
    imageReference: imageUrl(body),
    unit: requiredString(body, "unit", 64),
    quantityPerSeat: decimal(body, "quantityPerSeat", decimalPattern, false),
    pricePerSeat: decimal(body, "pricePerSeat", moneyPattern, true),
    currencyCode,
    minimumSeats,
    maximumSeats,
    availableStock: decimal(body, "availableStock", decimalPattern, true),
    offerClosesAt: dateTime(body, "offerClosesAt"),
    paymentDeadlineAt: dateTime(body, "paymentDeadlineAt"),
    productHandoverAt: dateTime(body, "productHandoverAt")
  };
}

export class CatalogService {
  constructor(private readonly repository: CatalogRepository) {}

  listProductTypes() {
    return this.repository.listProductTypes();
  }

  createProductType(body: unknown) {
    return this.repository.createProductType(parseProductType(body));
  }

  createOffer(sellerAccountId: string, body: unknown) {
    return this.repository.createOffer(
      parseOffer(uuid(sellerAccountId, "sellerAccountId"), body)
    );
  }

  listSellerOffers(
    sellerAccountId: string,
    query: { limit?: unknown; cursor?: unknown }
  ) {
    return this.repository.listSellerOffers(
      uuid(sellerAccountId, "sellerAccountId"),
      parsePage(query)
    );
  }

  async getSellerOffer(sellerAccountId: string, offerId: unknown) {
    const offer = await this.repository.findSellerOffer(
      uuid(sellerAccountId, "sellerAccountId"),
      uuid(offerId, "offerId")
    );

    if (!offer) {
      throw new ApiError(404, "OFFER_NOT_FOUND", "Offer not found");
    }

    return offer;
  }

  publishSellerOffer(sellerAccountId: string, offerId: unknown) {
    return this.repository.publishSellerOffer(
      uuid(sellerAccountId, "sellerAccountId"),
      uuid(offerId, "offerId")
    );
  }

  listPublicOffers(query: { limit?: unknown; cursor?: unknown }) {
    return this.repository.listPublicOffers(parsePage(query));
  }

  async getPublicOffer(offerId: unknown) {
    const offer = await this.repository.findPublicOffer(
      uuid(offerId, "offerId")
    );
    if (!offer) {
      throw new ApiError(404, "OFFER_NOT_FOUND", "Offer not found");
    }

    return offer;
  }
}
