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
  `PENDING` approval marker. No Offer endpoint is included in this phase.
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
  or logged by these services. Encryption, access scope, and retention policy
  remain **PENDING DECISION** before production use.
- Account lifecycle values are not interpreted by authentication because the
  schema's status vocabulary is unresolved. A future verifier or authorization
  policy must account for disabled/suspended accounts before production.
