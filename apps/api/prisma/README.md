# Prisma database

The Prisma schema contains the approved minimum Pilot V1 database models.
Lifecycle statuses remain strings where the business vocabulary is unresolved.
The schema does not define payment-provider, refund, or advanced settlement
models.

The schema intentionally leaves business lifecycle fields as strings and does
not add database checks for numeric ranges. Service operations must validate
those rules explicitly. In particular, stock reservation must be atomic, each
shipment allocation must match its order and offer, and each cash movement's
total must equal its order-line sum. Cash movement lines point to an order
charge and its order through a composite foreign key. Seller proceeds remain
separate from both Platform Charge components.

Seat bookings use a transaction-scoped PostgreSQL row lock on the Product
Offer, a conditional `available_stock >= requested_quantity` update, and
transactional Order/Booking writes. The application stores each Group member's
Customer identity and Seat count on a SeatBooking linked to the shared
CustomerOrder. No schema change or separate membership table is needed.

Delivery Charge values are configured by Product Type and snapshotted as
`order_charges`; the schema does not multiply them by quantity. Platform
Charge rule amounts are stored separately by component, without assuming
whether the basis is per order, per Seat, or another approved unit. The route
for remitting Platform Charges, payment cardinality, lifecycle vocabularies,
and mobile-number uniqueness remain unresolved.

Run these commands from the repository root:

```sh
pnpm --filter @marketplace/api prisma:generate
pnpm --filter @marketplace/api prisma:validate
```

Prisma generation and schema validation do not require a live database.
Database commands require a valid `DATABASE_URL` in `apps/api/.env` or the
process environment. Copy `apps/api/.env.example` to `apps/api/.env` and replace
its placeholder with a local PostgreSQL connection string; never commit `.env`.

Create and apply the initial development migration when a PostgreSQL database
is configured:

```sh
pnpm --filter @marketplace/api prisma:migrate:dev --name pilot_v1_initial
```

Apply existing migrations to a development database with
`prisma migrate dev`. Deploy already-created migrations to a deployment
database with:

```sh
pnpm --filter @marketplace/api prisma:migrate:deploy
```

Check database connectivity explicitly with:

```sh
pnpm --filter @marketplace/api db:check
```

The API server does not connect to PostgreSQL automatically.
