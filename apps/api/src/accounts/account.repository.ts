import { AccountRoleCode } from "../generated/prisma/enums.ts";
import type { Prisma, PrismaClient } from "../generated/prisma/client.ts";
import { ApiError } from "../errors/api-error.js";

const accountRecordSelect = {
  id: true,
  fullName: true,
  mobileNumber: true,
  mobileVerifiedAt: true,
  roles: {
    select: {
      role: true
    }
  },
  sellerProfile: {
    select: {
      approvalStatus: true,
      approvedAt: true,
      approvedByAccountId: true
    }
  }
} satisfies Prisma.AccountSelect;

const authorizationRecordSelect = {
  id: true,
  roles: {
    select: {
      role: true
    }
  }
} satisfies Prisma.AccountSelect;

export type AccountRecord = Prisma.AccountGetPayload<{
  select: typeof accountRecordSelect;
}>;

export type AccountAuthorizationRecord = Prisma.AccountGetPayload<{
  select: typeof authorizationRecordSelect;
}>;

export interface AccountAuthorizationReader {
  findAuthorizationRecord(
    accountId: string
  ): Promise<AccountAuthorizationRecord | null>;
}

export interface AccountProvisioningRepository extends AccountAuthorizationReader {
  createCustomerAccount(input: {
    fullName: string;
    mobileNumber: string;
    mobileVerifiedAt: Date;
  }): Promise<AccountRecord>;
  createSellerRegistration(input: {
    fullName: string;
    mobileNumber: string;
    mobileVerifiedAt: Date;
    nationalId: string;
    businessInformation: string;
  }): Promise<AccountRecord>;
  assignRole(accountId: string, role: AccountRoleCode): Promise<AccountRecord>;
}

export class AccountRepository implements AccountProvisioningRepository {
  constructor(private readonly getPrismaClient: () => PrismaClient) {}

  createCustomerAccount(input: {
    fullName: string;
    mobileNumber: string;
    mobileVerifiedAt: Date;
  }): Promise<AccountRecord> {
    return this.getPrismaClient().account.create({
      data: {
        fullName: input.fullName,
        mobileNumber: input.mobileNumber,
        mobileVerifiedAt: input.mobileVerifiedAt,
        roles: {
          create: {
            role: AccountRoleCode.CUSTOMER
          }
        }
      },
      select: accountRecordSelect
    });
  }

  createSellerRegistration(input: {
    fullName: string;
    mobileNumber: string;
    mobileVerifiedAt: Date;
    nationalId: string;
    businessInformation: string;
  }): Promise<AccountRecord> {
    return this.getPrismaClient().account.create({
      data: {
        fullName: input.fullName,
        mobileNumber: input.mobileNumber,
        mobileVerifiedAt: input.mobileVerifiedAt,
        roles: {
          create: {
            role: AccountRoleCode.SELLER
          }
        },
        sellerProfile: {
          create: {
            nationalId: input.nationalId,
            businessInformation: input.businessInformation,
            approvalStatus: "PENDING"
          }
        }
      },
      select: accountRecordSelect
    });
  }

  async assignRole(
    accountId: string,
    role: AccountRoleCode
  ): Promise<AccountRecord> {
    return this.getPrismaClient().$transaction(async (transaction) => {
      const account = await transaction.account.findUnique({
        where: { id: accountId },
        select: { id: true }
      });

      if (!account) {
        throw new ApiError(404, "ACCOUNT_NOT_FOUND", "Account not found");
      }

      await transaction.accountRole.upsert({
        where: {
          accountId_role: {
            accountId,
            role
          }
        },
        create: {
          accountId,
          role
        },
        update: {}
      });

      return transaction.account.findUniqueOrThrow({
        where: { id: accountId },
        select: accountRecordSelect
      });
    });
  }

  findAuthorizationRecord(
    accountId: string
  ): Promise<AccountAuthorizationRecord | null> {
    return this.getPrismaClient().account.findUnique({
      where: { id: accountId },
      select: authorizationRecordSelect
    });
  }
}
