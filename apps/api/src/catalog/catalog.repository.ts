import { AccountRoleCode, Prisma } from "../generated/prisma/client.ts";
import type { PrismaClient } from "../generated/prisma/client.ts";
import { ApiError } from "../errors/api-error.js";

const productTypeSelect = {
  id: true,
  code: true,
  name: true,
  deliveryChargeAmount: true,
  deliveryChargeCurrency: true,
  createdAt: true,
  updatedAt: true
} satisfies Prisma.ProductTypeSelect;

const publicOfferSelect = {
  id: true,
  productTypeId: true,
  productName: true,
  productDescription: true,
  imageReference: true,
  unit: true,
  quantityPerSeat: true,
  pricePerSeat: true,
  currencyCode: true,
  minimumSeats: true,
  maximumSeats: true,
  availableStock: true,
  offerClosesAt: true,
  paymentDeadlineAt: true,
  productHandoverAt: true,
  createdAt: true,
  productType: {
    select: {
      id: true,
      code: true,
      name: true,
      deliveryChargeAmount: true,
      deliveryChargeCurrency: true
    }
  }
} satisfies Prisma.ProductOfferSelect;

const sellerOfferSelect = {
  ...publicOfferSelect,
  sellerAccountId: true,
  collectionAgentAccountId: true,
  openingStockQuantity: true,
  reservedStock: true,
  status: true,
  updatedAt: true,
  collectionAgent: {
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
  }
} satisfies Prisma.ProductOfferSelect;

export type ProductTypeView = Prisma.ProductTypeGetPayload<{
  select: typeof productTypeSelect;
}>;
export type PublicOfferView = Prisma.ProductOfferGetPayload<{
  select: typeof publicOfferSelect;
}>;
export type SellerOfferView = Prisma.ProductOfferGetPayload<{
  select: typeof sellerOfferSelect;
}>;

export interface ProductTypeInput {
  code: string;
  name: string;
  deliveryChargeAmount: string | null;
  deliveryChargeCurrency: string | null;
}

export interface OfferInput {
  sellerAccountId: string;
  collectionAgentAccountId: string;
  productTypeId: string;
  productName: string;
  productDescription: string | null;
  imageReference: string;
  unit: string;
  quantityPerSeat: string;
  pricePerSeat: string;
  currencyCode: string;
  minimumSeats: number;
  maximumSeats: number;
  availableStock: string;
  offerClosesAt: Date;
  paymentDeadlineAt: Date;
  productHandoverAt: Date;
}

export interface CursorPage {
  limit: number;
  cursor?: string;
}

export class CatalogRepository {
  constructor(private readonly getPrismaClient: () => PrismaClient) {}

  listProductTypes(): Promise<ProductTypeView[]> {
    return this.getPrismaClient().productType.findMany({
      select: productTypeSelect,
      orderBy: [{ name: "asc" }, { id: "asc" }]
    });
  }

  async createProductType(input: ProductTypeInput): Promise<ProductTypeView> {
    try {
      return await this.getPrismaClient().productType.create({
        data: input,
        select: productTypeSelect
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ApiError(
          409,
          "PRODUCT_TYPE_CODE_EXISTS",
          "A Product Type with this code already exists"
        );
      }

      throw error;
    }
  }

  async createOffer(input: OfferInput): Promise<SellerOfferView> {
    return this.getPrismaClient().$transaction(async (transaction) => {
      const [seller, sellerRole] = await Promise.all([
        transaction.sellerProfile.findUnique({
          where: { accountId: input.sellerAccountId },
          select: { approvalStatus: true }
        }),
        transaction.accountRole.findUnique({
          where: {
            accountId_role: {
              accountId: input.sellerAccountId,
              role: AccountRoleCode.SELLER
            }
          },
          select: { accountId: true }
        })
      ]);

      if (!sellerRole) {
        throw new ApiError(
          403,
          "SELLER_ROLE_REQUIRED",
          "Seller role is required to create Offers"
        );
      }

      if (seller?.approvalStatus !== "APPROVED") {
        throw new ApiError(
          403,
          "SELLER_NOT_APPROVED",
          "An approved Seller profile is required to create Offers"
        );
      }

      const productType = await transaction.productType.findUnique({
        where: { id: input.productTypeId },
        select: { id: true }
      });

      if (!productType) {
        throw new ApiError(
          400,
          "INVALID_PRODUCT_TYPE",
          "The selected Product Type does not exist"
        );
      }

      const agent = await transaction.agentProfile.findUnique({
        where: { accountId: input.collectionAgentAccountId },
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
          "INVALID_COLLECTION_AGENT",
          "The selected account is not a Collection Agent"
        );
      }

      return transaction.productOffer.create({
        data: {
          sellerAccountId: input.sellerAccountId,
          collectionAgentAccountId: input.collectionAgentAccountId,
          productTypeId: input.productTypeId,
          productName: input.productName,
          productDescription: input.productDescription,
          imageReference: input.imageReference,
          unit: input.unit,
          quantityPerSeat: input.quantityPerSeat,
          pricePerSeat: input.pricePerSeat,
          currencyCode: input.currencyCode,
          minimumSeats: input.minimumSeats,
          maximumSeats: input.maximumSeats,
          openingStockQuantity: input.availableStock,
          reservedStock: "0",
          availableStock: input.availableStock,
          offerClosesAt: input.offerClosesAt,
          paymentDeadlineAt: input.paymentDeadlineAt,
          productHandoverAt: input.productHandoverAt,
          status: "DRAFT"
        },
        select: sellerOfferSelect
      });
    });
  }

  async listSellerOffers(
    sellerAccountId: string,
    page: CursorPage
  ): Promise<{ offers: SellerOfferView[]; nextCursor: string | null }> {
    if (page.cursor) {
      const cursorOffer = await this.getPrismaClient().productOffer.findFirst({
        where: { id: page.cursor, sellerAccountId },
        select: { id: true }
      });
      if (!cursorOffer) {
        throw new ApiError(400, "INVALID_CURSOR", "cursor is not valid");
      }
    }

    const offers = await this.getPrismaClient().productOffer.findMany({
      where: { sellerAccountId },
      select: sellerOfferSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: page.limit + 1,
      ...(page.cursor ? { cursor: { id: page.cursor }, skip: 1 } : {})
    });

    const hasNextPage = offers.length > page.limit;
    const result = hasNextPage ? offers.slice(0, page.limit) : offers;

    return {
      offers: result,
      nextCursor: hasNextPage ? (result.at(-1)?.id ?? null) : null
    };
  }

  findSellerOffer(
    sellerAccountId: string,
    offerId: string
  ): Promise<SellerOfferView | null> {
    return this.getPrismaClient().productOffer.findFirst({
      where: { id: offerId, sellerAccountId },
      select: sellerOfferSelect
    });
  }

  async publishSellerOffer(
    sellerAccountId: string,
    offerId: string
  ): Promise<{ offer: SellerOfferView; alreadyPublished: boolean }> {
    return this.getPrismaClient().$transaction(async (transaction) => {
      const [seller, sellerRole] = await Promise.all([
        transaction.sellerProfile.findUnique({
          where: { accountId: sellerAccountId },
          select: { approvalStatus: true }
        }),
        transaction.accountRole.findUnique({
          where: {
            accountId_role: {
              accountId: sellerAccountId,
              role: AccountRoleCode.SELLER
            }
          },
          select: { accountId: true }
        })
      ]);

      if (!sellerRole) {
        throw new ApiError(
          403,
          "SELLER_ROLE_REQUIRED",
          "Seller role is required to publish Offers"
        );
      }

      if (seller?.approvalStatus !== "APPROVED") {
        throw new ApiError(
          403,
          "SELLER_NOT_APPROVED",
          "An approved Seller profile is required to publish Offers"
        );
      }

      const existing = await transaction.productOffer.findFirst({
        where: { id: offerId, sellerAccountId },
        select: { id: true, status: true, offerClosesAt: true }
      });

      if (!existing) {
        throw new ApiError(404, "OFFER_NOT_FOUND", "Offer not found");
      }

      if (existing.status === "PUBLISHED") {
        return {
          offer: await transaction.productOffer.findUniqueOrThrow({
            where: { id: offerId },
            select: sellerOfferSelect
          }),
          alreadyPublished: true
        };
      }

      if (existing.status !== "DRAFT") {
        throw new ApiError(
          409,
          "OFFER_NOT_DRAFT",
          "Only draft Offers can be published"
        );
      }

      const now = new Date();
      if (existing.offerClosesAt <= now) {
        throw new ApiError(
          409,
          "OFFER_CLOSED",
          "An Offer cannot be published after its closing date"
        );
      }

      const updated = await transaction.productOffer.updateMany({
        where: {
          id: offerId,
          sellerAccountId,
          status: "DRAFT",
          offerClosesAt: { gt: now }
        },
        data: { status: "PUBLISHED" }
      });

      if (updated.count !== 1) {
        throw new ApiError(
          409,
          "OFFER_NOT_PUBLISHABLE",
          "The Offer could not be published in its current state"
        );
      }

      return {
        offer: await transaction.productOffer.findUniqueOrThrow({
          where: { id: offerId },
          select: sellerOfferSelect
        }),
        alreadyPublished: false
      };
    });
  }

  async listPublicOffers(
    page: CursorPage
  ): Promise<{ offers: PublicOfferView[]; nextCursor: string | null }> {
    const now = new Date();
    const visibleOfferWhere = {
      status: "PUBLISHED",
      offerClosesAt: { gt: now }
    };
    if (page.cursor) {
      const cursorOffer = await this.getPrismaClient().productOffer.findFirst({
        where: { id: page.cursor, ...visibleOfferWhere },
        select: { id: true }
      });
      if (!cursorOffer) {
        throw new ApiError(400, "INVALID_CURSOR", "cursor is not valid");
      }
    }

    const offers = await this.getPrismaClient().productOffer.findMany({
      where: visibleOfferWhere,
      select: publicOfferSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: page.limit + 1,
      ...(page.cursor ? { cursor: { id: page.cursor }, skip: 1 } : {})
    });

    const hasNextPage = offers.length > page.limit;
    const result = hasNextPage ? offers.slice(0, page.limit) : offers;

    return {
      offers: result,
      nextCursor: hasNextPage ? (result.at(-1)?.id ?? null) : null
    };
  }

  findPublicOffer(offerId: string): Promise<PublicOfferView | null> {
    return this.getPrismaClient().productOffer.findFirst({
      where: {
        id: offerId,
        status: "PUBLISHED",
        offerClosesAt: { gt: new Date() }
      },
      select: publicOfferSelect
    });
  }
}
