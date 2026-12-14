import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import type { Express } from "express";
import { AccountRepository } from "../src/accounts/account.repository.js";
import type { AccessTokenVerifier } from "../src/auth/access-token-verifier.js";
import { AccountRoleCode } from "../src/generated/prisma/enums.ts";
import { disconnectPrismaClient, getPrismaClient } from "../src/database/client.js";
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

databaseTest("Product Types and Offers enforce role, ownership, validation, and publication rules", async () => {
  const prisma = getPrismaClient();
  const accounts = new AccountRepository(() => prisma);
  const createdAccountIds: string[] = [];
  const tokenAccounts = new Map<string, string>();
  const productTypeIds: string[] = [];
  const offerIds: string[] = [];

  try {
    await prisma.$connect();

    const admin = await accounts.createCustomerAccount({
      fullName: "Catalog Test Admin",
      mobileNumber: testMobileNumber(),
      mobileVerifiedAt: new Date()
    });
    createdAccountIds.push(admin.id);
    await accounts.assignRole(admin.id, AccountRoleCode.ADMIN);

    const approvedSeller = await accounts.createSellerRegistration({
      fullName: "Approved Catalog Seller",
      mobileNumber: testMobileNumber(),
      mobileVerifiedAt: new Date(),
      nationalId: `TEST-${randomUUID().replaceAll("-", "").slice(0, 20)}`,
      businessInformation: "Catalog test seller"
    });
    createdAccountIds.push(approvedSeller.id);

    const otherApprovedSeller = await accounts.createSellerRegistration({
      fullName: "Other Catalog Seller",
      mobileNumber: testMobileNumber(),
      mobileVerifiedAt: new Date(),
      nationalId: `TEST-${randomUUID().replaceAll("-", "").slice(0, 20)}`,
      businessInformation: "Other catalog test seller"
    });
    createdAccountIds.push(otherApprovedSeller.id);

    const pendingSeller = await accounts.createSellerRegistration({
      fullName: "Pending Catalog Seller",
      mobileNumber: testMobileNumber(),
      mobileVerifiedAt: new Date(),
      nationalId: `TEST-${randomUUID().replaceAll("-", "").slice(0, 20)}`,
      businessInformation: "Pending catalog test seller"
    });
    createdAccountIds.push(pendingSeller.id);

    await prisma.sellerProfile.updateMany({
      where: {
        accountId: { in: [approvedSeller.id, otherApprovedSeller.id] }
      },
      data: {
        approvalStatus: "APPROVED",
        approvedAt: new Date(),
        approvedByAccountId: admin.id
      }
    });

    const agent = await accounts.createCustomerAccount({
      fullName: "Catalog Test Agent",
      mobileNumber: testMobileNumber(),
      mobileVerifiedAt: new Date()
    });
    createdAccountIds.push(agent.id);
    await accounts.assignRole(agent.id, AccountRoleCode.AGENT);
    await prisma.agentProfile.create({ data: { accountId: agent.id } });

    const nonAdmin = await accounts.createCustomerAccount({
      fullName: "Catalog Test Customer",
      mobileNumber: testMobileNumber(),
      mobileVerifiedAt: new Date()
    });
    createdAccountIds.push(nonAdmin.id);

    tokenAccounts.set("catalog-admin-token", admin.id);
    tokenAccounts.set("catalog-seller-token", approvedSeller.id);
    tokenAccounts.set("catalog-other-seller-token", otherApprovedSeller.id);
    tokenAccounts.set("catalog-pending-seller-token", pendingSeller.id);
    tokenAccounts.set("catalog-agent-token", agent.id);
    tokenAccounts.set("catalog-customer-token", nonAdmin.id);

    const verifier: AccessTokenVerifier = {
      async verifyAccessToken(token) {
        const accountId = tokenAccounts.get(token);
        return accountId ? { accountId } : null;
      }
    };

    const closesAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const validOffer = (productTypeId: string, collectionAgentAccountId = agent.id) => ({
      productTypeId,
      collectionAgentAccountId,
      productName: "Pilot Rice",
      productDescription: "Test-only product description",
      imageReference: "https://images.example.test/pilot-rice.jpg",
      unit: "kg",
      quantityPerSeat: "5.000000",
      pricePerSeat: "500.0000",
      currencyCode: "BDT",
      minimumSeats: 1,
      maximumSeats: 20,
      availableStock: "100.000000",
      offerClosesAt: closesAt,
      paymentDeadlineAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      productHandoverAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString()
    });

    await withServer(createApp({ accessTokenVerifier: verifier }), async (baseUrl) => {
      const createType = await fetch(`${baseUrl}/api/v1/admin/product-types`, {
        method: "POST",
        headers: {
          authorization: "Bearer catalog-admin-token",
          "content-type": "application/json"
        },
        body: JSON.stringify({
          code: `test-${randomUUID()}`,
          name: "Test Produce",
          deliveryChargeAmount: "25.0000",
          deliveryChargeCurrency: "BDT"
        })
      });
      assert.equal(createType.status, 201);
      const productType = (await createType.json()).productType;
      productTypeIds.push(productType.id);
      assert.equal(productType.deliveryChargeAmount, "25");
      assert.equal(productType.deliveryChargeCurrency, "BDT");

      const typeList = await fetch(`${baseUrl}/api/v1/product-types`, {
        headers: { authorization: "Bearer catalog-seller-token" }
      });
      assert.equal(typeList.status, 200);
      assert.ok(
        (await typeList.json()).productTypes.some(
          (item: { id: string }) => item.id === productType.id
        )
      );

      const customerTypeList = await fetch(`${baseUrl}/api/v1/product-types`, {
        headers: { authorization: "Bearer catalog-customer-token" }
      });
      assert.equal(customerTypeList.status, 403);

      const customerTypeCreation = await fetch(
        `${baseUrl}/api/v1/admin/product-types`,
        {
          method: "POST",
          headers: {
            authorization: "Bearer catalog-customer-token",
            "content-type": "application/json"
          },
          body: JSON.stringify({ code: "blocked", name: "Blocked" })
        }
      );
      assert.equal(customerTypeCreation.status, 403);

      const pendingOffer = await fetch(`${baseUrl}/api/v1/seller/offers`, {
        method: "POST",
        headers: {
          authorization: "Bearer catalog-pending-seller-token",
          "content-type": "application/json"
        },
        body: JSON.stringify(validOffer(productType.id))
      });
      assert.equal(pendingOffer.status, 403);
      assert.equal((await pendingOffer.json()).error.code, "SELLER_NOT_APPROVED");

      const invalidProductType = await fetch(`${baseUrl}/api/v1/seller/offers`, {
        method: "POST",
        headers: {
          authorization: "Bearer catalog-seller-token",
          "content-type": "application/json"
        },
        body: JSON.stringify(validOffer(randomUUID()))
      });
      assert.equal(invalidProductType.status, 400);
      assert.equal((await invalidProductType.json()).error.code, "INVALID_PRODUCT_TYPE");

      const invalidAgent = await fetch(`${baseUrl}/api/v1/seller/offers`, {
        method: "POST",
        headers: {
          authorization: "Bearer catalog-seller-token",
          "content-type": "application/json"
        },
        body: JSON.stringify(
          validOffer(productType.id, nonAdmin.id)
        )
      });
      assert.equal(invalidAgent.status, 400);
      assert.equal((await invalidAgent.json()).error.code, "INVALID_COLLECTION_AGENT");

      const invalidOffers = [
        { pricePerSeat: "-1.00" },
        { quantityPerSeat: "0" },
        { availableStock: "-0.1" },
        { minimumSeats: 21, maximumSeats: 20 },
        { imageReference: "javascript:alert(1)" },
        { offerClosesAt: "2026-02-31T12:00:00Z" }
      ];
      for (const invalidFields of invalidOffers) {
        const response = await fetch(`${baseUrl}/api/v1/seller/offers`, {
          method: "POST",
          headers: {
            authorization: "Bearer catalog-seller-token",
            "content-type": "application/json"
          },
          body: JSON.stringify({
            ...validOffer(productType.id),
            ...invalidFields
          })
        });
        assert.equal(response.status, 400);
      }

      const draftResponse = await fetch(`${baseUrl}/api/v1/seller/offers`, {
        method: "POST",
        headers: {
          authorization: "Bearer catalog-seller-token",
          "content-type": "application/json"
        },
        body: JSON.stringify(validOffer(productType.id))
      });
      assert.equal(draftResponse.status, 201);
      const draftOffer = (await draftResponse.json()).offer;
      offerIds.push(draftOffer.id);
      assert.equal(draftOffer.status, "DRAFT");
      assert.equal(draftOffer.availableStock, "100");
      assert.equal(draftOffer.openingStockQuantity, "100");

      const publicBeforePublish = await fetch(`${baseUrl}/api/v1/offers`);
      assert.equal(
        (await publicBeforePublish.json()).offers.some(
          (offer: { id: string }) => offer.id === draftOffer.id
        ),
        false
      );
      assert.equal(
        (
          await fetch(`${baseUrl}/api/v1/offers/${draftOffer.id}`)
        ).status,
        404
      );

      const publish = await fetch(
        `${baseUrl}/api/v1/seller/offers/${draftOffer.id}/publish`,
        {
          method: "POST",
          headers: { authorization: "Bearer catalog-seller-token" }
        }
      );
      assert.equal(publish.status, 200);
      assert.equal((await publish.json()).offer.status, "PUBLISHED");

      const otherDraftResponse = await fetch(`${baseUrl}/api/v1/seller/offers`, {
        method: "POST",
        headers: {
          authorization: "Bearer catalog-other-seller-token",
          "content-type": "application/json"
        },
        body: JSON.stringify(validOffer(productType.id))
      });
      assert.equal(otherDraftResponse.status, 201);
      const otherDraft = (await otherDraftResponse.json()).offer;
      offerIds.push(otherDraft.id);

      const publicAfterPublish = await fetch(`${baseUrl}/api/v1/offers`);
      const publicOffers = (await publicAfterPublish.json()).offers;
      assert.ok(
        publicOffers.some((offer: { id: string }) => offer.id === draftOffer.id)
      );
      assert.equal(
        publicOffers.some((offer: { id: string }) => offer.id === otherDraft.id),
        false
      );
      assert.equal("sellerAccountId" in publicOffers[0], false);
      assert.equal("collectionAgentAccountId" in publicOffers[0], false);
      assert.equal("status" in publicOffers[0], false);

      const privateOtherOffer = await fetch(
        `${baseUrl}/api/v1/seller/offers/${otherDraft.id}`,
        { headers: { authorization: "Bearer catalog-seller-token" } }
      );
      assert.equal(privateOtherOffer.status, 404);

      const ownOffers = await fetch(`${baseUrl}/api/v1/seller/offers`, {
        headers: { authorization: "Bearer catalog-seller-token" }
      });
      assert.equal(ownOffers.status, 200);
      assert.ok(
        (await ownOffers.json()).offers.some(
          (offer: { id: string }) => offer.id === draftOffer.id
        )
      );

      const publicDetail = await fetch(
        `${baseUrl}/api/v1/offers/${draftOffer.id}`
      );
      assert.equal(publicDetail.status, 200);
      assert.equal(
        (await publicDetail.json()).offer.productType.id,
        productType.id
      );

      const invalidJson = await fetch(`${baseUrl}/api/v1/admin/product-types`, {
        method: "POST",
        headers: {
          authorization: "Bearer catalog-admin-token",
          "content-type": "application/json"
        },
        body: "{invalid"
      });
      assert.equal(invalidJson.status, 400);
      assert.equal((await invalidJson.json()).error.code, "INVALID_JSON");
    });
  } finally {
    try {
      if (offerIds.length > 0) {
        await prisma.productOffer.deleteMany({
          where: { id: { in: offerIds } }
        });
      }
      if (productTypeIds.length > 0) {
        await prisma.productType.deleteMany({
          where: { id: { in: productTypeIds } }
        });
      }
      if (createdAccountIds.length > 0) {
        await prisma.agentProfile.deleteMany({
          where: { accountId: { in: createdAccountIds } }
        });
        await prisma.sellerProfile.deleteMany({
          where: { accountId: { in: createdAccountIds } }
        });
        await prisma.accountRole.deleteMany({
          where: { accountId: { in: createdAccountIds } }
        });
        await prisma.account.deleteMany({
          where: { id: { in: createdAccountIds } }
        });
      }
    } finally {
      await disconnectPrismaClient();
    }
  }
});
