import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import type { Express } from "express";
import { AccountRepository } from "../src/accounts/account.repository.js";
import type { AccessTokenVerifier } from "../src/auth/access-token-verifier.js";
import { AccountRoleCode } from "../src/generated/prisma/enums.ts";
import { getPrismaClient, disconnectPrismaClient } from "../src/database/client.js";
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

databaseTest("Seller profile review and approval enforce access and state rules", async () => {
  const prisma = getPrismaClient();
  const accounts = new AccountRepository(() => prisma);
  const createdAccountIds: string[] = [];
  const tokenAccounts = new Map<string, string>();

  try {
    await prisma.$connect();

    const pendingSellerNid = `TEST-${randomUUID()
      .replaceAll("-", "")
      .slice(0, 20)}`;
    const pendingSeller = await accounts.createSellerRegistration({
      fullName: "Pending Seller",
      mobileNumber: testMobileNumber(),
      mobileVerifiedAt: new Date(),
      nationalId: pendingSellerNid,
      businessInformation: "Test-only pending seller information"
    });
    createdAccountIds.push(pendingSeller.id);

    const selfApprovingSeller = await accounts.createSellerRegistration({
      fullName: "Self Approving Seller",
      mobileNumber: testMobileNumber(),
      mobileVerifiedAt: new Date(),
      nationalId: `TEST-${randomUUID()
        .replaceAll("-", "")
        .slice(0, 20)}`,
      businessInformation: "Test-only seller information"
    });
    createdAccountIds.push(selfApprovingSeller.id);
    await accounts.assignRole(selfApprovingSeller.id, AccountRoleCode.ADMIN);

    const admin = await accounts.createCustomerAccount({
      fullName: "Test Admin",
      mobileNumber: testMobileNumber(),
      mobileVerifiedAt: new Date()
    });
    createdAccountIds.push(admin.id);
    await accounts.assignRole(admin.id, AccountRoleCode.ADMIN);

    const customer = await accounts.createCustomerAccount({
      fullName: "Test Customer",
      mobileNumber: testMobileNumber(),
      mobileVerifiedAt: new Date()
    });
    createdAccountIds.push(customer.id);

    tokenAccounts.set("pending-seller-test-token", pendingSeller.id);
    tokenAccounts.set("self-seller-test-token", selfApprovingSeller.id);
    tokenAccounts.set("admin-test-token", admin.id);
    tokenAccounts.set("customer-test-token", customer.id);

    const verifier: AccessTokenVerifier = {
      async verifyAccessToken(token) {
        const accountId = tokenAccounts.get(token);
        return accountId ? { accountId } : null;
      }
    };

    await withServer(createApp({ accessTokenVerifier: verifier }), async (baseUrl) => {
      const sellerView = await fetch(`${baseUrl}/api/v1/sellers/me`, {
        headers: { authorization: "Bearer pending-seller-test-token" }
      });
      assert.equal(sellerView.status, 200);
      const sellerViewBody = await sellerView.json();
      assert.equal(sellerViewBody.seller.accountId, pendingSeller.id);
      assert.equal(sellerViewBody.seller.approvalStatus, "PENDING");
      assert.equal("nationalId" in sellerViewBody.seller, false);

      const customerSellerView = await fetch(`${baseUrl}/api/v1/sellers/me`, {
        headers: { authorization: "Bearer customer-test-token" }
      });
      assert.equal(customerSellerView.status, 403);

      const pendingQueue = await fetch(
        `${baseUrl}/api/v1/admin/sellers/pending`,
        { headers: { authorization: "Bearer admin-test-token" } }
      );
      assert.equal(pendingQueue.status, 200);
      const pendingQueueBody = await pendingQueue.json();
      assert.ok(
        pendingQueueBody.sellers.some(
          (seller: { accountId: string }) =>
            seller.accountId === pendingSeller.id
        )
      );
      assert.equal(
        "nationalId" in pendingQueueBody.sellers[0],
        false
      );

      const unauthorizedReview = await fetch(
        `${baseUrl}/api/v1/admin/sellers/${pendingSeller.id}`,
        { headers: { authorization: "Bearer customer-test-token" } }
      );
      assert.equal(unauthorizedReview.status, 403);

      const adminReview = await fetch(
        `${baseUrl}/api/v1/admin/sellers/${pendingSeller.id}`,
        { headers: { authorization: "Bearer admin-test-token" } }
      );
      assert.equal(adminReview.status, 200);
      const adminReviewBody = await adminReview.json();
      assert.equal(
        adminReviewBody.seller.nationalId,
        pendingSellerNid
      );

      const selfApproval = await fetch(
        `${baseUrl}/api/v1/admin/sellers/${selfApprovingSeller.id.toUpperCase()}/approve`,
        { method: "POST", headers: { authorization: "Bearer self-seller-test-token" } }
      );
      assert.equal(selfApproval.status, 403);
      assert.equal(
        (await selfApproval.json()).error.code,
        "SELF_APPROVAL_FORBIDDEN"
      );

      const nonAdminApproval = await fetch(
        `${baseUrl}/api/v1/admin/sellers/${pendingSeller.id}/approve`,
        { method: "POST", headers: { authorization: "Bearer customer-test-token" } }
      );
      assert.equal(nonAdminApproval.status, 403);
      assert.equal((await nonAdminApproval.json()).error.code, "FORBIDDEN");

      const approval = await fetch(
        `${baseUrl}/api/v1/admin/sellers/${pendingSeller.id}/approve`,
        { method: "POST", headers: { authorization: "Bearer admin-test-token" } }
      );
      assert.equal(approval.status, 200);
      const approvalBody = await approval.json();
      assert.equal(approvalBody.seller.approvalStatus, "APPROVED");
      assert.equal(approvalBody.seller.approvedByAccountId, admin.id);
      assert.equal(approvalBody.alreadyApproved, false);
      assert.equal("nationalId" in approvalBody.seller, false);

      const repeatApproval = await fetch(
        `${baseUrl}/api/v1/admin/sellers/${pendingSeller.id}/approve`,
        { method: "POST", headers: { authorization: "Bearer admin-test-token" } }
      );
      assert.equal(repeatApproval.status, 200);
      const repeatedBody = await repeatApproval.json();
      assert.equal(repeatedBody.alreadyApproved, true);
      assert.equal(
        repeatedBody.seller.approvedAt,
        approvalBody.seller.approvedAt
      );
      assert.equal(
        repeatedBody.seller.approvedByAccountId,
        approvalBody.seller.approvedByAccountId
      );

      const approvedSellerView = await fetch(`${baseUrl}/api/v1/sellers/me`, {
        headers: { authorization: "Bearer pending-seller-test-token" }
      });
      assert.equal(
        (await approvedSellerView.json()).seller.approvalStatus,
        "APPROVED"
      );

      const updatedPendingQueue = await fetch(
        `${baseUrl}/api/v1/admin/sellers/pending`,
        { headers: { authorization: "Bearer admin-test-token" } }
      );
      const updatedPendingQueueBody = await updatedPendingQueue.json();
      assert.equal(
        updatedPendingQueueBody.sellers.some(
          (seller: { accountId: string }) =>
            seller.accountId === pendingSeller.id
        ),
        false
      );
    });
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
