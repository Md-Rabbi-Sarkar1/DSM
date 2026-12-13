import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import express, { type Express } from "express";
import { AccountRepository } from "../src/accounts/account.repository.js";
import { AccountService } from "../src/accounts/account.service.js";
import type {
  AccountAuthorizationReader,
  AccountAuthorizationRecord,
  AccountProvisioningRepository
} from "../src/accounts/account.repository.js";
import type { AccessTokenVerifier } from "../src/auth/access-token-verifier.js";
import { authenticate } from "../src/auth/authenticate.js";
import { requireRole } from "../src/auth/require-role.js";
import { AccountRoleCode } from "../src/generated/prisma/enums.ts";
import { getPrismaClient, disconnectPrismaClient } from "../src/database/client.js";
import { ApiError } from "../src/errors/api-error.js";
import { errorHandler } from "../src/middleware/error-handler.js";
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

function unusedProvisioningRepository(): AccountProvisioningRepository {
  return {
    createCustomerAccount: async () => {
      throw new Error("Account persistence should not be called");
    },
    createSellerRegistration: async () => {
      throw new Error("Account persistence should not be called");
    },
    assignRole: async () => {
      throw new Error("Account persistence should not be called");
    },
    findAuthorizationRecord: async () => null
  };
}

test("registration fails closed when no OTP verifier is configured", async () => {
  const service = new AccountService(unusedProvisioningRepository());

  await assert.rejects(
    service.registerCustomer({
      fullName: "Pilot Customer",
      mobileNumber: "+8801700000000",
      otpCode: "not-logged"
    }),
    (error: unknown) =>
      error instanceof ApiError &&
      error.statusCode === 503 &&
      error.code === "OTP_PROVIDER_NOT_CONFIGURED"
  );
});

test("authentication route fails closed when no access-token verifier is configured", async () => {
  await withServer(createApp(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { authorization: "Bearer token-not-real" }
    });

    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      error: {
        code: "AUTHENTICATION_NOT_CONFIGURED",
        message: "Authentication provider is not configured"
      }
    });
  });
});

test("bearer authentication and role checks use current account roles", async () => {
  const accountId = randomUUID();
  let roles: AccountAuthorizationRecord["roles"] = [
    { role: AccountRoleCode.CUSTOMER }
  ];
  const accounts: AccountAuthorizationReader = {
    async findAuthorizationRecord(requestedAccountId) {
      if (requestedAccountId !== accountId) {
        return null;
      }

      return { id: accountId, roles };
    }
  };
  const verifier: AccessTokenVerifier = {
    async verifyAccessToken(token) {
      return token === "test-token" ? { accountId } : null;
    }
  };
  const application = express();

  application.get(
    "/admin",
    authenticate(verifier, accounts),
    requireRole(AccountRoleCode.ADMIN),
    (_req, res) => res.status(200).json({ allowed: true })
  );
  application.get(
    "/customer",
    authenticate(verifier, accounts),
    requireRole(AccountRoleCode.CUSTOMER),
    (_req, res) => res.status(200).json({ allowed: true })
  );
  application.use(errorHandler);

  await withServer(application, async (baseUrl) => {
    const noToken = await fetch(`${baseUrl}/customer`);
    assert.equal(noToken.status, 401);

    const invalidToken = await fetch(`${baseUrl}/customer`, {
      headers: { authorization: "Bearer invalid-token" }
    });
    assert.equal(invalidToken.status, 401);

    const forbidden = await fetch(`${baseUrl}/admin`, {
      headers: { authorization: "Bearer test-token" }
    });
    assert.equal(forbidden.status, 403);

    const allowed = await fetch(`${baseUrl}/customer`, {
      headers: { authorization: "Bearer test-token" }
    });
    assert.equal(allowed.status, 200);
    assert.deepEqual(await allowed.json(), { allowed: true });

    roles = [
      { role: AccountRoleCode.CUSTOMER },
      { role: AccountRoleCode.ADMIN }
    ];
    const newlyAuthorized = await fetch(`${baseUrl}/admin`, {
      headers: { authorization: "Bearer test-token" }
    });
    assert.equal(newlyAuthorized.status, 200);
  });
});

const databaseTest = process.env.DATABASE_URL ? test : test.skip;

databaseTest("account and role persistence is atomic and supports schema roles", async () => {
  const prisma = getPrismaClient();
  const repository = new AccountRepository(() => prisma);
  const createdAccountIds: string[] = [];
  const now = new Date();

  try {
    await prisma.$connect();

    const customer = await repository.createCustomerAccount({
      fullName: "Pilot Customer",
      mobileNumber: `+8801${randomUUID().replaceAll("-", "").slice(0, 9)}`,
      mobileVerifiedAt: now
    });
    createdAccountIds.push(customer.id);

    assert.deepEqual(
      customer.roles.map(({ role }) => role),
      [AccountRoleCode.CUSTOMER]
    );
    assert.equal(customer.sellerProfile, null);

    await repository.assignRole(customer.id, AccountRoleCode.SELLER);
    await repository.assignRole(customer.id, AccountRoleCode.CUSTOMER);
    const authorizationRecord =
      await repository.findAuthorizationRecord(customer.id);

    assert.deepEqual(
      authorizationRecord?.roles.map(({ role }) => role).sort(),
      [AccountRoleCode.CUSTOMER, AccountRoleCode.SELLER].sort()
    );

    const seller = await repository.createSellerRegistration({
      fullName: "Pilot Seller",
      mobileNumber: `+8801${randomUUID().replaceAll("-", "").slice(0, 9)}`,
      mobileVerifiedAt: now,
      nationalId: `TEST-${randomUUID().replaceAll("-", "").slice(0, 20)}`,
      businessInformation: "Test-only seller information"
    });
    createdAccountIds.push(seller.id);

    assert.deepEqual(
      seller.roles.map(({ role }) => role),
      [AccountRoleCode.SELLER]
    );
    assert.equal(seller.sellerProfile?.approvalStatus, "PENDING");
    assert.equal(seller.sellerProfile?.approvedAt, null);

    await assert.rejects(
      repository.assignRole(randomUUID(), AccountRoleCode.ADMIN),
      (error: unknown) =>
        error instanceof ApiError &&
        error.statusCode === 404 &&
        error.code === "ACCOUNT_NOT_FOUND"
    );
  } finally {
    try {
      if (createdAccountIds.length > 0) {
        await prisma.$transaction([
          prisma.sellerProfile.deleteMany({
            where: { accountId: { in: createdAccountIds } }
          }),
          prisma.accountRole.deleteMany({
            where: { accountId: { in: createdAccountIds } }
          }),
          prisma.account.deleteMany({
            where: { id: { in: createdAccountIds } }
          })
        ]);
      }
    } finally {
      await disconnectPrismaClient();
    }
  }
});
