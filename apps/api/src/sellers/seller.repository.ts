import { AccountRoleCode } from "../generated/prisma/enums.ts";
import type { Prisma, PrismaClient } from "../generated/prisma/client.ts";
import { ApiError } from "../errors/api-error.js";

const publicProfileSelect = {
  accountId: true,
  businessInformation: true,
  approvalStatus: true,
  approvedAt: true,
  createdAt: true,
  account: {
    select: {
      fullName: true
    }
  }
} satisfies Prisma.SellerProfileSelect;

const pendingProfileSelect = {
  accountId: true,
  approvalStatus: true,
  createdAt: true,
  account: {
    select: {
      fullName: true
    }
  }
} satisfies Prisma.SellerProfileSelect;

const adminReviewSelect = {
  accountId: true,
  nationalId: true,
  businessInformation: true,
  approvalStatus: true,
  approvedAt: true,
  approvedByAccountId: true,
  createdAt: true,
  account: {
    select: {
      fullName: true,
      mobileNumber: true
    }
  }
} satisfies Prisma.SellerProfileSelect;

export type SellerProfileView = Prisma.SellerProfileGetPayload<{
  select: typeof publicProfileSelect;
}>;

export type SellerPendingView = Prisma.SellerProfileGetPayload<{
  select: typeof pendingProfileSelect;
}>;

export type SellerAdminReview = Prisma.SellerProfileGetPayload<{
  select: typeof adminReviewSelect;
}>;

export interface SellerApprovalResult {
  seller: SellerAdminReview;
  alreadyApproved: boolean;
}

export class SellerRepository {
  constructor(private readonly getPrismaClient: () => PrismaClient) {}

  findOwnProfile(accountId: string): Promise<SellerProfileView | null> {
    return this.getPrismaClient().sellerProfile.findUnique({
      where: { accountId },
      select: publicProfileSelect
    });
  }

  listPending(input: {
    limit: number;
    cursor?: string;
  }): Promise<{ sellers: SellerPendingView[]; nextCursor: string | null }> {
    return this.getPrismaClient().sellerProfile
      .findMany({
        where: { approvalStatus: "PENDING" },
        select: pendingProfileSelect,
        orderBy: [{ createdAt: "asc" }, { accountId: "asc" }],
        take: input.limit + 1,
        ...(input.cursor
          ? {
              cursor: { accountId: input.cursor },
              skip: 1
            }
          : {})
      })
      .then((sellers) => {
        const hasNextPage = sellers.length > input.limit;
        const page = hasNextPage ? sellers.slice(0, input.limit) : sellers;

        return {
          sellers: page,
          nextCursor: hasNextPage ? (page.at(-1)?.accountId ?? null) : null
        };
      });
  }

  findAdminReview(accountId: string): Promise<SellerAdminReview | null> {
    return this.getPrismaClient().sellerProfile.findUnique({
      where: { accountId },
      select: adminReviewSelect
    });
  }

  async approvePending(
    sellerAccountId: string,
    adminAccountId: string
  ): Promise<SellerApprovalResult> {
    sellerAccountId = sellerAccountId.toLowerCase();
    adminAccountId = adminAccountId.toLowerCase();

    if (sellerAccountId === adminAccountId) {
      throw new ApiError(
        403,
        "SELF_APPROVAL_FORBIDDEN",
        "An Admin cannot approve their own Seller profile"
      );
    }

    return this.getPrismaClient().$transaction(async (transaction) => {
      const adminRole = await transaction.accountRole.findUnique({
        where: {
          accountId_role: {
            accountId: adminAccountId,
            role: AccountRoleCode.ADMIN
          }
        },
        select: { accountId: true }
      });

      if (!adminRole) {
        throw new ApiError(403, "FORBIDDEN", "Admin role is required");
      }

      const existing = await transaction.sellerProfile.findUnique({
        where: { accountId: sellerAccountId },
        select: adminReviewSelect
      });

      if (!existing) {
        throw new ApiError(404, "SELLER_NOT_FOUND", "Seller profile not found");
      }

      if (existing.approvalStatus === "APPROVED") {
        if (!existing.approvedAt || !existing.approvedByAccountId) {
          throw new ApiError(
            409,
            "SELLER_APPROVAL_STATE_INVALID",
            "Seller approval record is inconsistent"
          );
        }

        return { seller: existing, alreadyApproved: true };
      }

      if (existing.approvalStatus !== "PENDING") {
        throw new ApiError(
          409,
          "SELLER_NOT_PENDING",
          "Only pending Seller profiles can be approved"
        );
      }

      const result = await transaction.sellerProfile.updateMany({
        where: {
          accountId: sellerAccountId,
          approvalStatus: "PENDING"
        },
        data: {
          approvalStatus: "APPROVED",
          approvedAt: new Date(),
          approvedByAccountId: adminAccountId
        }
      });

      if (result.count === 0) {
        const current = await transaction.sellerProfile.findUnique({
          where: { accountId: sellerAccountId },
          select: adminReviewSelect
        });

        if (!current) {
          throw new ApiError(404, "SELLER_NOT_FOUND", "Seller profile not found");
        }

        if (
          current.approvalStatus === "APPROVED" &&
          current.approvedAt &&
          current.approvedByAccountId
        ) {
          return { seller: current, alreadyApproved: true };
        }

        throw new ApiError(
          409,
          "SELLER_NOT_PENDING",
          "Only pending Seller profiles can be approved"
        );
      }

      const seller = await transaction.sellerProfile.findUniqueOrThrow({
        where: { accountId: sellerAccountId },
        select: adminReviewSelect
      });

      return { seller, alreadyApproved: false };
    });
  }
}
