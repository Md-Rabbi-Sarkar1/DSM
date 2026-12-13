# API local development

The API uses the shared Prisma Client configured in `src/database/client.ts`.
The client is created lazily, so starting the health endpoint does not require
an active database connection.

Copy `.env.example` to `.env` and set `DATABASE_URL` to a private development
database. Never commit `.env` or paste its connection string into logs, issues,
or chat. Database setup, migrations, and connectivity commands are documented
in [`prisma/README.md`](./prisma/README.md).

Run API checks from the repository root:

```sh
pnpm --filter @marketplace/api typecheck
pnpm --filter @marketplace/api test
pnpm --filter @marketplace/api build
```

Database persistence tests run only when `DATABASE_URL` is configured. They
use generated test-only identities and remove those rows after the test.

## Accounts and authentication foundation

- Account and role writes use Prisma nested writes or transactions. Role
  assignments are idempotent and use the schema's `AccountRoleCode` enum.
- Seller registration records NID and business information and starts with a
  `PENDING` approval marker.
- The authentication middleware accepts an injected access-token verifier,
  loads current roles from PostgreSQL on each request, and fails closed if no
  verifier is configured. `GET /api/v1/auth/me` returns only the account ID
  and roles.
- `MobileOtpVerifier` is an integration interface only. No OTP generation,
  delivery, storage, vendor integration, or production verifier is implemented.
  Public registration/login routes and token issuance remain unavailable until
  the owner selects the provider and policies. In particular, phone
  normalization, mobile-number uniqueness/number sharing, OTP expiry/retry and
  resend rules, token format/lifetime/revocation, and permitted role combinations
  remain **PENDING DECISION**.
- Seller NID is sensitive. It is not returned by the authentication endpoint
  or logged by these services. `GET /api/v1/sellers/me` returns the Seller's
  profile without NID. Admin-only review endpoints may return NID:
  `GET /api/v1/admin/sellers/pending` lists pending profiles without NID,
  while `GET /api/v1/admin/sellers/:sellerAccountId` includes NID for review.
  `POST /api/v1/admin/sellers/:sellerAccountId/approve` changes a pending
  profile to `APPROVED`; repeat approval is idempotent. Sellers cannot approve
  themselves, and the Admin role is rechecked in the approval transaction.
  No rejection or other approval transitions are implemented. Encryption,
  access scope, and retention policy remain **PENDING DECISION** before
  production use.
- Account lifecycle values are not interpreted by authentication because the
  schema's status vocabulary is unresolved. A future verifier or authorization
  policy must account for disabled/suspended accounts before production.

## Product Types and Offers

- Authenticated Sellers and Admins can list Product Types with
  `GET /api/v1/product-types`; Admins can also list them with
  `GET /api/v1/admin/product-types` and create them with
  `POST /api/v1/admin/product-types`.
- The approved `ProductType` model has no availability field, so Product Type
  availability updates are not implemented. Product Types may optionally
  include a Delivery Charge amount and currency together. This API only stores
  that configuration; it does not calculate, collect, or settle charges.
- Approved Sellers can create Offers with `POST /api/v1/seller/offers`, list
  their own Offers with `GET /api/v1/seller/offers`, and retrieve an owned
  Offer with `GET /api/v1/seller/offers/:offerId`. Creation validates the
  Seller approval, Product Type, Collection Agent profile and Agent role,
  numeric bounds, seat limits, currency code, date-time syntax, and HTTPS
  image reference. Decimal values must be sent as strings to preserve precision.
- New Offers start as `DRAFT`. The owning approved Seller can publish using
  `POST /api/v1/seller/offers/:offerId/publish`; only draft Offers with a
  future closing date can be published. Re-publishing is idempotent. No other
  Offer lifecycle transitions are implemented.
- `GET /api/v1/offers` and `GET /api/v1/offers/:offerId` are public and return
  only `PUBLISHED` Offers whose closing date has not passed. Public responses
  omit Seller account and Collection Agent identities. A Seller cannot retrieve
  another Seller's private Offer; it is returned as not found.
- Lists accept `limit` (default 50, maximum 100) and an optional UUID `cursor`.
- No image-upload provider is configured. The Offer stores a validated HTTPS
  image reference only; production upload, storage, and image-access policy
  remain **PENDING DECISION**. The API does not fetch the referenced URL.
- Agent availability/status vocabulary and Product Type availability are not
  represented in the approved schema and remain **PENDING DECISION**; selection
  currently verifies that an Agent profile and `AGENT` role exist.
- The exact ordering among the Offer closing date, payment deadline, and
  product handover time remains **PENDING DECISION**. The API validates each
  timestamp and requires a future closing date at publication; it does not
  impose an unapproved ordering among the three fields.
- Offer creation does not reserve stock. Atomic stock reservation remains part
  of the later Booking implementation.
