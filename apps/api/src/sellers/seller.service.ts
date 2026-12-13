import { ApiError } from "../errors/api-error.js";
import type { SellerRepository } from "./seller.repository.js";

const accountIdPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const defaultPageSize = 50;
const maximumPageSize = 100;

function validateAccountId(accountId: string): string {
  if (!accountIdPattern.test(accountId)) {
    throw new ApiError(400, "VALIDATION_ERROR", "sellerAccountId is invalid");
  }

  return accountId.toLowerCase();
}

function parsePageSize(value: unknown): number {
  if (value === undefined) {
    return defaultPageSize;
  }

  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    throw new ApiError(400, "VALIDATION_ERROR", "limit must be an integer");
  }

  const limit = Number(value);

  if (!Number.isSafeInteger(limit) || limit < 1 || limit > maximumPageSize) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      `limit must be between 1 and ${maximumPageSize}`
    );
  }

  return limit;
}

function parseCursor(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string" || !accountIdPattern.test(value)) {
    throw new ApiError(400, "VALIDATION_ERROR", "cursor is invalid");
  }

  return value.toLowerCase();
}

export class SellerService {
  constructor(private readonly repository: SellerRepository) {}

  async getOwnProfile(accountId: string) {
    const profile = await this.repository.findOwnProfile(
      validateAccountId(accountId)
    );

    if (!profile) {
      throw new ApiError(404, "SELLER_NOT_FOUND", "Seller profile not found");
    }

    return profile;
  }

  listPending(input: { limit?: unknown; cursor?: unknown }) {
    return this.repository.listPending({
      limit: parsePageSize(input.limit),
      cursor: parseCursor(input.cursor)
    });
  }

  async getAdminReview(accountId: string) {
    const profile = await this.repository.findAdminReview(
      validateAccountId(accountId)
    );

    if (!profile) {
      throw new ApiError(404, "SELLER_NOT_FOUND", "Seller profile not found");
    }

    return profile;
  }

  approveSeller(sellerAccountId: string, adminAccountId: string) {
    return this.repository.approvePending(
      validateAccountId(sellerAccountId),
      validateAccountId(adminAccountId)
    );
  }
}
