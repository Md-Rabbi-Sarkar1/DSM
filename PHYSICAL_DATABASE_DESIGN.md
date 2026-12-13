# Pilot V1 Physical Database Design Proposal

**Status:** Planning proposal only; not a schema or implementation authorization.
**Database:** PostgreSQL
**Sources:** [BUSINESS_SPECIFICATION.md](./BUSINESS_SPECIFICATION.md), [BUSINESS_WORKFLOWS.md](./BUSINESS_WORKFLOWS.md), [STATE_TRANSITIONS.md](./STATE_TRANSITIONS.md), [ROLE_PERMISSION_MATRIX.md](./ROLE_PERMISSION_MATRIX.md), [ARCHITECTURE_DESIGN.md](./ARCHITECTURE_DESIGN.md), and [DATABASE_DESIGN.md](./DATABASE_DESIGN.md).

This proposal translates the approved conceptual design into candidate PostgreSQL tables, columns, key relationships, and integrity mechanisms. Names, columns, types, and constraints below are proposed physical design choices, not approved implementation details. Where a physical rule depends on an unresolved business decision, the dependency is marked `PENDING DECISION`; do not implement an assumption from this document.

No SQL file, ORM model, migration, or application code is part of this proposal.

## 1. Design Overview

The proposal uses a normalized PostgreSQL relational model for account participation, Offers and Seats, individually identifiable Customer Orders, Agent fulfillment, separate financial records, and operational review. PostgreSQL is accessed only by the Node.js modular-monolith backend; Next.js and any future React Native client communicate through the backend API.

It preserves the Pilot V1 flow:

**Direct Seller/Supplier → Collection Agent → Local Transport → Destination Agent → Customer pickup**

Key modeling choices in this proposal:

- Account identity is separated from role-specific profiles. A many-to-many account/role assignment can represent multiple roles, but which role combinations are allowed remains `PENDING DECISION`.
- Individual Purchase and Group Buying use the same `product_offers`, `seat_bookings`, and `customer_orders` model.
- Customer Orders remain separate records. Allocation tables preserve the relation between bookings, Orders, and shared Shipments.
- A `shipments` unique constraint proposes exactly one Shipment per Product Offer + Destination Agent. Lost Shipment, Partial Fulfillment, and Reshipment handling remain `PENDING DECISION`; their design may require revisiting this constraint.
- Charges, payments, receipts, refunds, and settlements are separate records. This proposal does not calculate fees, refunds, transport allocation, or settlement proceeds.
- Actual local transport cost is captured separately from Customer Delivery Charges so the approved comparison can be audited; cost allocation and reconciliation rules remain pending.
- Append-oriented operational and audit records are proposed for traceability. The exact audit policy, retention, access, and correction rules remain `PENDING DECISION`.

The baseline contains **39 candidate tables**, including proposed confirmation Seat snapshots and Order-level receiving records. These are physical-design candidates and may be revised after the pending decisions are resolved.

## 2. PostgreSQL Design Principles

1. **Explicit relational integrity:** Use primary keys and foreign keys for stable relationships. Avoid cascading deletion of Orders, payment records, Shipments, evidence, or audit history.
2. **Portable PostgreSQL types:** Use `UUID` keys, `TEXT` for unresolved labels/statuses, `NUMERIC` for quantities and money, and `TIMESTAMPTZ` for event times. Avoid floating-point types for monetary values.
3. **No premature enums:** Offer, Seat, Order, Shipment, payment, refund, and dispute status vocabularies are incomplete. Use an unconstrained `TEXT` status column only if needed by implementation; do not constrain it to invented values.
4. **No implied role permissions:** Account-role rows describe assigned roles, not authorization grants. Enforce only role combinations approved by the product owner.
5. **Concurrency-safe stock changes:** Reservation and release must be atomic, idempotent, and auditable. A database transaction with row locking or an equivalent concurrency-safe approach is recommended.
6. **Financial traceability:** Store each obligation, payment, allocation, receipt, refund, and settlement separately. Keep amounts as exact decimals and retain Agent-recorded evidence where applicable.
7. **Preserve historical meaning:** Use restrictive foreign keys and retain transaction-time records. Offer snapshots, immutable financial corrections, and retention periods require further decisions.
8. **No assumptions hidden in constraints:** Database `CHECK` constraints should enforce only approved invariants or clearly identified technical integrity recommendations. Cross-row business conditions need transaction logic, triggers, or later-approved mechanisms.
9. **Consistent naming:** Use lowercase `snake_case` table and column names. A plural table name denotes a collection; `_id` denotes a foreign key.
10. **Index deliberately:** PostgreSQL does not automatically index referencing foreign-key columns. Index foreign keys and query paths identified in Section 8; confirm actual query plans before deployment.

### Proposed common conventions

- IDs: `UUID PRIMARY KEY`; generate in the application or with PostgreSQL's `gen_random_uuid()` where the deployed PostgreSQL version supports it.
- Timestamps: `TIMESTAMPTZ`; store an unambiguous instant and render it in the chosen user timezone. The timezone/display policy remains `PENDING DECISION`.
- Monetary values: proposal `NUMERIC(19,4)` plus a `CHAR(3)` currency code. Scale, rounding, and whether Pilot V1 is BDT-only remain `PENDING DECISION`; do not use `REAL` or `DOUBLE PRECISION` for money.
- Product quantities: proposal `NUMERIC(20,6)` plus an Offer unit. This allows fractional or whole-unit representations without deciding a product taxonomy. Unit-specific precision remains `PENDING DECISION`.
- Status and category labels: `TEXT` until approved vocabularies exist. No database enum is proposed.
- Optional JSON: Use `JSONB` only for supplementary audit metadata or a configuration representation approved later. Do not place authoritative money, status, or relationship data only in JSON.

## 3. Proposed Tables

| Group | Proposed tables |
|---|---|
| Identity and Agent operations | `accounts`, `account_roles`, `customer_profiles`, `seller_profiles`, `agent_profiles`, `agent_collection_points`, `customer_locations`, `agent_coverage_areas`, `agent_availability` |
| Offers, booking, and Orders | `product_offers`, `media_assets`, `media_links`, `seat_bookings`, `stock_movements`, `seller_group_confirmations`, `seller_group_confirmation_seats`, `customer_orders`, `order_seat_allocations`, `destination_agent_changes` |
| Shipment and pickup | `shipments`, `shipment_order_allocations`, `seller_handover_records`, `shipment_receiving_records`, `order_receiving_records`, `transport_cost_records`, `pickup_verifications`, `pickup_otp_attempts` |
| Finance | `charge_configurations`, `charges`, `payment_transactions`, `payment_allocations`, `digital_receipts`, `refunds`, `seller_settlements` |
| Disputes, reviews, and operations | `operational_issue_reports`, `disputes`, `seller_reviews`, `admin_actions`, `audit_events` |

These are physical-design candidates, not a requirement for one table per conceptual entity. The following column catalog is a proposal; unresolved cardinalities and alternatives are called out in Section 15.

## 4. Columns and PostgreSQL Data Types

Each table has the common columns `id UUID PRIMARY KEY` and `created_at TIMESTAMPTZ NOT NULL`; these are omitted from the table-specific column lists below. Other timestamps (such as `booked_at`, `received_at`, and `recorded_at`) represent distinct business events and are listed where applicable. A table with a natural composite key may use that instead, subject to final review.

Notation: `FK → table.column` means a proposed foreign key. `UNIQUE` and `CHECK` annotations are proposals unless separately identified as confirmed in Sections 6–7.

### 4.1 Identity and Agent operations

| Table | Proposed columns (in addition to common columns) |
|---|---|
| `accounts` | `mobile_number TEXT NOT NULL`; `mobile_verified_at TIMESTAMPTZ NULL`; `account_status TEXT NULL`. A unique constraint on normalized mobile number is a proposal only; account sharing and number-change rules are unresolved. |
| `account_roles` | `account_id UUID NOT NULL FK → accounts.id`; `role_code TEXT NOT NULL CHECK role_code IN ('customer', 'seller', 'agent', 'admin')`; `assigned_at TIMESTAMPTZ NOT NULL`; `assigned_by_account_id UUID NULL FK → accounts.id`. Proposed role codes are the established roles; allowed role combinations remain `PENDING DECISION`. |
| `customer_profiles` | `account_id UUID NOT NULL UNIQUE FK → accounts.id`; `role_code TEXT NOT NULL CHECK role_code = 'customer'`; composite FK `(account_id, role_code) → account_roles(account_id, role_code)`. Customer NID is not required and is not included in this proposal. Contact information may remain on `accounts`; exact identity/contact ownership is a technical choice. |
| `seller_profiles` | `account_id UUID NOT NULL UNIQUE FK → accounts.id`; `role_code TEXT NOT NULL CHECK role_code = 'seller'`; composite FK `(account_id, role_code) → account_roles(account_id, role_code)`; `nid TEXT NOT NULL`; `business_information JSONB NOT NULL`; `approval_status TEXT NULL`; `approved_at TIMESTAMPTZ NULL`; `approved_by_account_id UUID NULL FK → accounts.id`. The business-information fields and approval status/transition values are `PENDING DECISION`; `JSONB` is a temporary proposal, not a settled field model. |
| `agent_profiles` | `account_id UUID NOT NULL UNIQUE FK → accounts.id`; `role_code TEXT NOT NULL CHECK role_code = 'agent'`; composite FK `(account_id, role_code) → account_roles(account_id, role_code)`; `agent_status TEXT NULL`; `appointed_at TIMESTAMPTZ NULL`. Onboarding, employment, verification, and status values are `PENDING DECISION`. |
| `agent_collection_points` | `agent_id UUID NOT NULL UNIQUE FK → agent_profiles.id`; `point_name TEXT NULL`; `address_text TEXT NOT NULL`; `division TEXT NULL`; `district TEXT NULL`; `upazila_thana TEXT NULL`; `area_locality TEXT NULL`; `is_current BOOLEAN NOT NULL`. One fixed Collection Point per Agent is the proposed representation. The `NOT NULL` FK and `UNIQUE` constraint ensure every point belongs to one Agent and an Agent has at most one point; they do not require a point for every Agent. If mandatory participation is retained, create the Agent profile and its required Collection Point atomically in one backend transaction. Point reassignment/history and geographic authority remain `PENDING DECISION`. |
| `customer_locations` | `customer_account_id UUID NOT NULL FK → customer_profiles.account_id`; `label TEXT NULL`; `division TEXT NULL`; `district TEXT NULL`; `upazila_thana TEXT NULL`; `area_locality TEXT NULL`; `detailed_address TEXT NOT NULL`; `is_current BOOLEAN NOT NULL`. Whether locations are snapshotted onto Orders is `PENDING DECISION`. |
| `agent_coverage_areas` | `agent_id UUID NOT NULL FK → agent_profiles.id`; `area_level TEXT NOT NULL`; `area_identifier TEXT NULL`; `area_name TEXT NOT NULL`; `is_active BOOLEAN NOT NULL`. Geographic hierarchy and identifier source are `PENDING DECISION`. |
| `agent_availability` | `agent_id UUID NOT NULL FK → agent_profiles.id`; `starts_at TIMESTAMPTZ NOT NULL`; `ends_at TIMESTAMPTZ NULL`; `availability_code TEXT NOT NULL`; `updated_by_account_id UUID NULL FK → accounts.id`. Availability states and recurrence/calendar rules are `PENDING DECISION`. |

`account_roles` supports multiple role assignments technically, but it does not authorize any combination. The source documents do not decide whether a person can hold multiple roles, including Seller and Customer.

### 4.2 Offers, booking, and Orders

| Table | Proposed columns (in addition to common columns) |
|---|---|
| `product_offers` | `seller_id UUID NOT NULL FK → seller_profiles.id`; `collection_agent_id UUID NOT NULL FK → agent_profiles.id`; `product_type TEXT NOT NULL`; `product_name TEXT NOT NULL`; `product_description TEXT NULL`; `unit TEXT NOT NULL`; `quantity_per_seat NUMERIC(20,6) NOT NULL`; `price_per_seat NUMERIC(19,4) NOT NULL`; `currency_code CHAR(3) NOT NULL`; `minimum_seats INTEGER NOT NULL`; `maximum_seats INTEGER NOT NULL`; `opening_stock_quantity NUMERIC(20,6) NOT NULL`; `reserved_stock NUMERIC(20,6) NOT NULL`; `available_stock NUMERIC(20,6) NOT NULL`; `offer_closes_at TIMESTAMPTZ NOT NULL`; `payment_deadline_at TIMESTAMPTZ NOT NULL`; `product_handover_at TIMESTAMPTZ NOT NULL`; `status_code TEXT NULL`. No payment is required at booking or for Seller Group Confirmation. Product Price and Customer Platform Charge are paid in cash at pickup; Delivery Charge may be paid in cash during transport or at pickup. The purpose/effect of `payment_deadline_at` under this flow remains `PENDING DECISION`. `opening_stock_quantity` records the initially offered total; `reserved_stock` and `available_stock` are cached projections of `stock_movements`. Their post-fulfillment relationship and stock semantics remain `PENDING DECISION`. Product Type taxonomy, price scale/currency, status vocabulary, edit/version rules, and validation between stock and Maximum Seats also remain pending. |
| `media_assets` | `storage_provider TEXT NULL`; `object_key TEXT NOT NULL`; `mime_type TEXT NULL`; `byte_size BIGINT NULL`; `uploaded_by_account_id UUID NULL FK → accounts.id`; `retention_until TIMESTAMPTZ NULL`. Provider, access, retention, deletion, and size limits are `PENDING DECISION`. |
| `media_links` | `media_asset_id UUID NOT NULL FK → media_assets.id`; `owner_type TEXT NOT NULL`; `owner_id UUID NOT NULL`; `purpose TEXT NULL`. `owner_type`/`owner_id` is a polymorphic reference and cannot have a conventional FK to every owner table. Separate typed link tables are an alternative if strict referential integrity is required. |
| `seat_bookings` | `product_offer_id UUID NOT NULL FK → product_offers.id`; `customer_account_id UUID NOT NULL FK → customer_profiles.account_id`; `destination_agent_id UUID NOT NULL FK → agent_profiles.id`; `seat_count INTEGER NOT NULL`; `status_code TEXT NULL`; `booked_at TIMESTAMPTZ NOT NULL`; `idempotency_key TEXT NULL`. This proposal uses one booking row with a seat count; one-row-per-Seat is an alternative because Seat granularity is `PENDING DECISION`. This Agent value must not be an independent authority from `customer_orders.destination_agent_id`; assignment authority and any retained non-authoritative snapshot remain `PENDING DECISION`. |
| `stock_movements` | `product_offer_id UUID NOT NULL FK → product_offers.id`; `seat_booking_id UUID NULL FK → seat_bookings.id`; `movement_type TEXT NOT NULL`; `seat_delta INTEGER NULL`; `available_delta NUMERIC(20,6) NOT NULL`; `reserved_delta NUMERIC(20,6) NOT NULL`; `occurred_at TIMESTAMPTZ NOT NULL`; `recorded_by_account_id UUID NULL FK → accounts.id`; `idempotency_key TEXT NULL`; `reason TEXT NULL`. The ledger is the proposed source of truth; `product_offers` balances are projections. Only reservation and release deltas are specified here; other movement types and reconciliation remain `PENDING DECISION`. |
| `seller_group_confirmations` | `product_offer_id UUID NOT NULL FK → product_offers.id`; `seller_id UUID NOT NULL FK → seller_profiles.id`; `confirmed_at TIMESTAMPTZ NOT NULL`; `recorded_by_account_id UUID NOT NULL FK → accounts.id`; `note TEXT NULL`. Seller Group Confirmation is independent of payment status. The Offer-to-confirmation cardinality and confirmation history/retry behavior remain `PENDING DECISION`. |
| `seller_group_confirmation_seats` | `seller_group_confirmation_id UUID NOT NULL FK → seller_group_confirmations.id`; `seat_booking_id UUID NOT NULL FK → seat_bookings.id`; `seat_ordinal INTEGER NULL`; `captured_at TIMESTAMPTZ NOT NULL`. One immutable snapshot row represents one included logical Seat Booking/Seat at confirmation time, regardless of payment status. If a booking row contains multiple Seats, `(seat_booking_id, seat_ordinal)` is a candidate Seat reference; if each Seat has its own row, reference that row instead. The Seat identity/granularity and resulting key are `PENDING DECISION`; do not treat the nullable ordinal as a finalized schema choice. This snapshot records confirmation membership only; it does not require or capture payment evidence. |
| `customer_orders` | `customer_account_id UUID NOT NULL FK → customer_profiles.account_id`; `destination_agent_id UUID NOT NULL FK → agent_profiles.id`; `order_number TEXT NOT NULL`; `status_code TEXT NULL`; `pickup_deadline_at TIMESTAMPTZ NULL`; `completed_at TIMESTAMPTZ NULL`. Order creation timing, status values, Order composition, and whether the Destination Agent belongs on the Order or booking are `PENDING DECISION`. If both this field and the booking field are retained, only one may be authoritative; the other must be explicitly derived or a synchronized snapshot. |
| `order_seat_allocations` | `customer_order_id UUID NOT NULL FK → customer_orders.id`; `seat_booking_id UUID NOT NULL FK → seat_bookings.id`; `seat_count INTEGER NOT NULL`. This is a proposed association to preserve individual Order allocations. Whether a booking can be split across Orders or an Order can combine bookings is `PENDING DECISION`. |
| `destination_agent_changes` | `customer_order_id UUID NULL FK → customer_orders.id`; `seat_booking_id UUID NULL FK → seat_bookings.id`; `previous_destination_agent_id UUID NOT NULL FK → agent_profiles.id`; `new_destination_agent_id UUID NOT NULL FK → agent_profiles.id`; `actor_account_id UUID NOT NULL FK → accounts.id`; `changed_at TIMESTAMPTZ NOT NULL`; `admin_action_id UUID NULL FK → admin_actions.id`; `reason TEXT NULL`. A check requires exactly one of `customer_order_id` or `seat_booking_id`. This records changes, not initial assignment. The assignment's authoritative level and how Admin approval is linked are `PENDING DECISION`; post-confirmation changes require Admin approval. |

No seat ownership transfer or separate Individual/Group purchase table is proposed.

### 4.3 Shipment and pickup

| Table | Proposed columns (in addition to common columns) |
|---|---|
| `shipments` | `shipment_number TEXT NOT NULL`; `product_offer_id UUID NOT NULL FK → product_offers.id`; `destination_agent_id UUID NOT NULL FK → agent_profiles.id`; `created_by_agent_id UUID NOT NULL FK → agent_profiles.id`; `total_quantity NUMERIC(20,6) NOT NULL`; `status_code TEXT NULL`; `transport_handover_at TIMESTAMPTZ NOT NULL`. Proposed `UNIQUE (product_offer_id, destination_agent_id)` implements the confirmed grouping rule; lost/partial/reshipment handling may require a product-owner-approved exception model before implementation. |
| `shipment_order_allocations` | `shipment_id UUID NOT NULL FK → shipments.id`; `customer_order_id UUID NOT NULL FK → customer_orders.id`; `order_seat_allocation_id UUID NULL FK → order_seat_allocations.id`; `seat_count INTEGER NULL`; `quantity NUMERIC(20,6) NOT NULL`. The model preserves per-Order identity within a shared Shipment. Cross-checking that the Order's Offer and Destination Agent match the Shipment requires transactional validation or a later-approved composite-key design. |
| `seller_handover_records` | `product_offer_id UUID NOT NULL FK → product_offers.id`; `seller_id UUID NOT NULL FK → seller_profiles.id`; `collection_agent_id UUID NOT NULL FK → agent_profiles.id`; `quantity_received NUMERIC(20,6) NOT NULL`; `visible_condition TEXT NULL`; `packaging_condition TEXT NULL`; `received_at TIMESTAMPTZ NOT NULL`; `issue_reported BOOLEAN NOT NULL`; `handover_completed_at TIMESTAMPTZ NULL`; `idempotency_key TEXT NULL`; `notes TEXT NULL`. `quantity_received` records the handover-level quantity. For a shortage, the actual quantity for the affected Customer Order is recorded on the linked `operational_issue_reports` record. Evidence/media references use `media_links`. Handover completion must not be recorded until the per-Seat Seller Platform Charge is confirmed. Handover idempotency-key scope, status vocabulary, issue details, and partial stock handling are `PENDING DECISION`. |
| `shipment_receiving_records` | `shipment_id UUID NOT NULL FK → shipments.id`; `destination_agent_id UUID NOT NULL FK → agent_profiles.id`; `quantity_received NUMERIC(20,6) NOT NULL`; `visible_condition TEXT NULL`; `packaging_condition TEXT NULL`; `received_at TIMESTAMPTZ NOT NULL`; `issue_reported BOOLEAN NOT NULL`; `notes TEXT NULL`. This remains the Shipment-level receiving record; it does not replace separate Order-level receipt confirmation. |
| `order_receiving_records` | `shipment_order_allocation_id UUID NOT NULL FK → shipment_order_allocations.id`; `shipment_receiving_record_id UUID NOT NULL FK → shipment_receiving_records.id`; `destination_agent_id UUID NOT NULL FK → agent_profiles.id`; `quantity_received NUMERIC(20,6) NOT NULL`; `visible_condition TEXT NULL`; `packaging_condition TEXT NULL`; `issue_reported BOOLEAN NOT NULL`; `received_at TIMESTAMPTZ NOT NULL`; `recorded_at TIMESTAMPTZ NOT NULL`; `idempotency_key TEXT NULL`; `notes TEXT NULL`. The allocation links this record to its Shipment and Customer Order; the Shipment receiving record links it to the Shipment-level receipt. This candidate records each Order-level receipt event without assuming a single-event cardinality or status vocabulary. The event/idempotency cardinality and handling of partial receipt remain `PENDING DECISION`. |
| `transport_cost_records` | `shipment_id UUID NOT NULL FK → shipments.id`; `amount NUMERIC(19,4) NOT NULL`; `currency_code CHAR(3) NOT NULL`; `recorded_by_agent_id UUID NOT NULL FK → agent_profiles.id`; `incurred_at TIMESTAMPTZ NULL`; `recorded_at TIMESTAMPTZ NOT NULL`; `evidence_reference TEXT NULL`; `notes TEXT NULL`. This stores reported actual transport costs for comparison/review; whether cost is one amount or multiple entries per Shipment, evidence requirements, cash custody, and reconciliation are `PENDING DECISION`. |
| `pickup_verifications` | One row per issued pickup challenge: `customer_order_id UUID NOT NULL FK → customer_orders.id`; `destination_agent_id UUID NOT NULL FK → agent_profiles.id`; `customer_account_id UUID NOT NULL FK → customer_profiles.account_id`; `verification_reference TEXT NULL`; `verification_secret_hash BYTEA NULL`; `issued_at TIMESTAMPTZ NOT NULL`; `expires_at TIMESTAMPTZ NOT NULL`; `verified_at TIMESTAMPTZ NULL`; `consumed_at TIMESTAMPTZ NULL`. Store neither plaintext OTP nor reusable OTP secrets. Expiration duration, provider strategy, hashing/key management, resend/invalidation rules, and retention are `PENDING DECISION`. |
| `pickup_otp_attempts` | `pickup_verification_id UUID NOT NULL FK → pickup_verifications.id`; `attempted_at TIMESTAMPTZ NOT NULL`; `outcome_code TEXT NOT NULL`; `recorded_by_agent_id UUID NULL FK → agent_profiles.id`; `verification_reference TEXT NULL`. One row records one attempt without storing the submitted OTP. Attempt outcomes, attempt limits, and retention are `PENDING DECISION`. |

### 4.4 Finance

| Table | Proposed columns (in addition to common columns) |
|---|---|
| `charge_configurations` | `configuration_type TEXT NOT NULL`; `fixed_amount NUMERIC(19,4) NULL`; `maximum_amount NUMERIC(19,4) NULL`; `currency_code CHAR(3) NULL`; `parameters JSONB NULL`; `effective_from TIMESTAMPTZ NULL`; `effective_to TIMESTAMPTZ NULL`; `created_by_account_id UUID NOT NULL FK → accounts.id`. This candidate supports fixed platform charges and Admin-defined Delivery Charge rules/maximums without encoding a formula. Configuration types, effective dating, versioning, and formula representation are `PENDING DECISION`. |
| `charges` | `charge_type TEXT NOT NULL`; `payer_account_id UUID NOT NULL FK → accounts.id`; `product_offer_id UUID NULL FK → product_offers.id`; `seat_booking_id UUID NULL FK → seat_bookings.id`; `customer_order_id UUID NULL FK → customer_orders.id`; `seller_handover_record_id UUID NULL FK → seller_handover_records.id`; `charge_configuration_id UUID NULL FK → charge_configurations.id`; `amount NUMERIC(19,4) NOT NULL`; `currency_code CHAR(3) NOT NULL`; `status_code TEXT NULL`. The charge-to-Seat/booking/Order/handover association and lifecycle are `PENDING DECISION`; do not impose an exclusive-subject check until resolved. Linking to a configuration is proposed for traceability; effective-version/snapshot rules remain pending. |
| `payment_transactions` | `payer_account_id UUID NOT NULL FK → accounts.id`; `payment_method TEXT NOT NULL`; `channel TEXT NOT NULL`; `amount NUMERIC(19,4) NOT NULL`; `currency_code CHAR(3) NOT NULL`; `status_code TEXT NULL`; `idempotency_key TEXT NULL`; `recorded_by_agent_id UUID NOT NULL FK → agent_profiles.id`; `verified_at TIMESTAMPTZ NULL`. Pilot V1 payments are cash-only and must be recorded by the responsible Agent. The `channel` context vocabulary, cash custody, status/verification semantics, retries, and transaction grouping are `PENDING DECISION`. No online-payment provider or verification fields are proposed. |
| `payment_allocations` | `payment_transaction_id UUID NOT NULL FK → payment_transactions.id`; `charge_id UUID NOT NULL FK → charges.id`; `allocated_amount NUMERIC(19,4) NOT NULL`; `currency_code CHAR(3) NOT NULL`. This join-table proposal permits flexible payment/charge linkage; whether multiple charges per payment, partial payment, or multiple payments per charge are permitted remains `PENDING DECISION`. |
| `digital_receipts` | `payment_transaction_id UUID NOT NULL FK → payment_transactions.id`; `receipt_number TEXT NOT NULL`; `amount NUMERIC(19,4) NOT NULL`; `payment_method TEXT NOT NULL`; `issued_at TIMESTAMPTZ NOT NULL`; `idempotency_key TEXT NULL`; `product_offer_id UUID NULL FK → product_offers.id`; `customer_order_id UUID NULL FK → customer_orders.id`; `seller_handover_record_id UUID NULL FK → seller_handover_records.id`; `receipt_payload JSONB NULL`. Pilot V1 receipts document cash payments only. The Seller receipt must include Amount, Payment Method, Transaction ID if applicable, Date and Time, and related Offer/Order ID. Persistence, customer receipt fields, receipt/payment cardinality, and idempotency-key scope remain `PENDING DECISION`. |
| `refunds` | `customer_order_id UUID NULL FK → customer_orders.id`; `charge_id UUID NULL FK → charges.id`; `original_payment_transaction_id UUID NULL FK → payment_transactions.id`; `amount NUMERIC(19,4) NOT NULL`; `currency_code CHAR(3) NOT NULL`; `status_code TEXT NULL`; `decided_by_account_id UUID NULL FK → accounts.id`; `processed_at TIMESTAMPTZ NULL`; `provider_reference TEXT NULL`. This is a future-feature candidate, not a Pilot V1 refund workflow. Refund components, eligibility, calculation, linkage, processing method/timing, partial refunds, and status are `PENDING DECISION`. |
| `seller_settlements` | `seller_id UUID NOT NULL FK → seller_profiles.id`; `customer_order_id UUID NOT NULL FK → customer_orders.id`; `amount NUMERIC(19,4) NULL`; `currency_code CHAR(3) NULL`; `payout_method TEXT NULL`; `status_code TEXT NULL`; `provider_reference TEXT NULL`; `eligible_at TIMESTAMPTZ NOT NULL`; `paid_at TIMESTAMPTZ NULL`. Eligibility is per completed Order. Calculation, release schedule, deductions, reconciliation, and payout attempts are `PENDING DECISION`; no unique Order constraint is proposed until retry/adjustment rules are settled. |

### 4.5 Disputes, reviews, and operations

| Table | Proposed columns (in addition to common columns) |
|---|---|
| `operational_issue_reports` | `reported_by_agent_id UUID NOT NULL FK → agent_profiles.id`; `product_offer_id UUID NULL FK → product_offers.id`; `shipment_id UUID NULL FK → shipments.id`; `customer_order_id UUID NULL FK → customer_orders.id`; `seller_handover_record_id UUID NULL FK → seller_handover_records.id`; `actual_quantity_received NUMERIC(20,6) NULL`; `issue_description TEXT NOT NULL`; `status_code TEXT NULL`; `reported_at TIMESTAMPTZ NOT NULL`; `reviewed_by_account_id UUID NULL FK → accounts.id`; `decision_note TEXT NULL`. For a Seller handover shortage, the report must identify the affected Customer Order and handover and preserve that Order's actual received quantity; supporting photos/details use `media_links`. Keep these fields nullable for other issue types; no expected-quantity, adjustment, or resolution rule is inferred. Issue categories, links to Disputes, and resolution lifecycle are pending. |
| `disputes` | `customer_order_id UUID NOT NULL FK → customer_orders.id`; `customer_account_id UUID NOT NULL FK → customer_profiles.account_id`; `description TEXT NOT NULL`; `status_code TEXT NULL`; `decided_by_account_id UUID NULL FK → accounts.id`; `decision_note TEXT NULL`; `decided_at TIMESTAMPTZ NULL`. Dispute multiplicity per Order, categories, evidence, remedies, and complete lifecycle are `PENDING DECISION`. |
| `seller_reviews` | `customer_account_id UUID NOT NULL FK → customer_profiles.account_id`; `seller_id UUID NOT NULL FK → seller_profiles.id`; `customer_order_id UUID NULL FK → customer_orders.id`; `product_offer_id UUID NULL FK → product_offers.id`; `rating SMALLINT NOT NULL`; `review_text TEXT NULL`; `moderation_status TEXT NULL`. The 1–5 rating is confirmed; review subject, eligibility, uniqueness, moderation, and visibility remain `PENDING DECISION`. |
| `admin_actions` | `admin_account_id UUID NOT NULL FK → accounts.id`; `action_type TEXT NOT NULL`; `target_type TEXT NOT NULL`; `target_id UUID NOT NULL`; `decision TEXT NULL`; `reason TEXT NULL`; `occurred_at TIMESTAMPTZ NOT NULL`; `correlation_id UUID NULL`. This records approval, cancellation, dispute, refund, penalty, and configuration decisions as applicable. For Seller inability to fulfill after confirmation, the Admin decision and related operational actions must be recorded in the audit trail. Exact action vocabulary and target-specific FK design remain pending. |
| `audit_events` | `actor_account_id UUID NULL FK → accounts.id`; `actor_kind TEXT NOT NULL`; `event_type TEXT NOT NULL`; `target_type TEXT NOT NULL`; `target_id UUID NOT NULL`; `occurred_at TIMESTAMPTZ NOT NULL`; `correlation_id UUID NULL`; `details JSONB NULL`. Proposed for important financial and operational traceability, including the Admin decision and related operational actions when Seller cannot fulfill after confirmation. Append-only policy, sensitive-data exclusions, access, wider event scope, and retention are `PENDING DECISION`. |

Polymorphic target fields in `media_links`, `admin_actions`, and `audit_events` do not provide a database-enforced FK to each possible target. If strict target referential integrity is required, use typed link/action tables or an approved shared parent-record pattern instead.

## 5. Primary Keys and Foreign Keys

### Primary keys

- Proposed primary key for each table is `id UUID`, except `account_roles`, where either a UUID key plus `UNIQUE (account_id, role_code)` or a composite primary key `(account_id, role_code)` is suitable.
- Do not use phone numbers, government IDs, payment references, or human-readable Order/Shipment numbers as primary keys.
- Public identifiers such as `order_number`, `shipment_number`, and `receipt_number` are separate unique candidate columns; format and generation are `PENDING DECISION`.

### Foreign-key map

Principal FK relationships are listed in the table catalog. Important relationship groups:

- Profiles and role assignments → `accounts`.
- `customer_profiles`, `seller_profiles`, and `agent_profiles` → matching `account_roles` rows, using `(account_id, role_code)` composite foreign keys.
- `product_offers` → approved `seller_profiles` and selected `agent_profiles`.
- `seat_bookings` → `product_offers`, Customer profile/account, and a candidate Destination Agent reference that may be authoritative or a defined snapshot.
- `customer_orders` → Customer account and a candidate Destination Agent reference that may be authoritative or a defined snapshot.
- `seller_group_confirmation_seats` → one Seller Group Confirmation and one booking-level Seat reference, preserving which active bookings were included regardless of payment status.
- `destination_agent_changes` → either the affected booking or Order, prior/new Agent profiles, actor account, and optional Admin action.
- `order_seat_allocations` → `customer_orders` and `seat_bookings`.
- `shipments` → Product Offer and Destination Agent; `shipment_order_allocations` → Shipments, Orders, and their Seat allocations.
- Handover/receiving/pickup records → Offer, Shipment, Order, and Agent records as shown in the catalog; `order_receiving_records` → a Shipment/Order allocation and its Shipment-level receiving record; `pickup_otp_attempts` → the issued pickup challenge; `transport_cost_records` → Shipment and recording Agent.
- `charges` → payer and any approved business subject; `payment_allocations` → payment transactions and charges.
- Receipts, refunds, settlements, disputes, reviews, configuration, and operational history → their business records and responsible accounts.

Use `ON DELETE RESTRICT` (or equivalent no-cascade behavior) for financial, fulfillment, review, and audit history. Account/profile deactivation and archival rules are `PENDING DECISION`; physical deletion should not erase a transaction trail.

Polymorphic references cannot use normal foreign keys. Prefer typed join tables if product-owner decisions require strict FK enforcement rather than accepting the proposal's documented limitation.

## 6. Unique Constraints

Proposed constraints:

| Constraint | Purpose | Status |
|---|---|---|
| `UNIQUE (account_id, role_code)` on `account_roles`, plus profile `CHECK` for its fixed role code and composite FK to `account_roles` | Prevent duplicate role assignments and ensure a role-specific profile has its matching role assignment. | PostgreSQL can enforce this consistency. This does not approve any role combination. |
| `UNIQUE (account_id)` on each role-specific profile table | Avoid duplicate profiles for one account and profile type. | Proposed identity model; profile multiplicity and allowed combinations remain `PENDING DECISION`. |
| `UNIQUE (product_offer_id, destination_agent_id)` on `shipments` | Enforce the confirmed one-Shipment-per-Offer-plus-Destination-Agent grouping. | Confirmed grouping expressed as a physical constraint. Reshipment exceptions are pending and may require an approved revision. |
| `UNIQUE (order_number)`, `UNIQUE (shipment_number)`, `UNIQUE (receipt_number)` | Ensure public references are unambiguous. | Proposed; numbering/format rules pending. |
| Unique non-null booking idempotency key scoped to Customer | Prevent a retried request from creating the same booking twice. | Technical retry protection, not a rule forbidding multiple legitimate bookings; scope and retention are pending. |
| Unique non-null stock movement idempotency key scoped to operation | Prevent a retried reservation/release operation from applying twice. | Technical recommendation; operation identity and key retention are pending. |
| At most one opening-stock movement per Product Offer | Prevent Offer creation retries from adding the initial stock more than once. | Candidate partial uniqueness or equivalent idempotency protection; the movement-type representation and key scope remain `PENDING DECISION`. |
| Unique non-null cash-payment recording idempotency key within its approved scope | Prevent a retried Agent/client request from recording the same cash payment operation twice. | Scope/key retention and duplicate resolution are `PENDING DECISION`; do not prohibit separate legitimate payments against a charge. |
| Unique non-null idempotency keys for handover completion, Order receiving events, and receipt issuance within their approved operation scopes | Return the prior result for a retried operation rather than creating duplicate completion, receiving, or receipt records. | Candidate technical protection only. Key scope and retention are `PENDING DECISION`; do not impose one handover, receiving event, or receipt per Offer, Order, or payment. |
| Optional unique normalized mobile number on `accounts` | Avoid duplicate login identities. | `PENDING DECISION`; do not enforce until shared-number and account-recovery behavior are approved. |
| Candidate unique key for each logical Seat within one confirmation snapshot | Prevent the same logical Seat from appearing twice in one snapshot. | Use `(seller_group_confirmation_id, seat_booking_id)` if each booking row represents a Seat, or `(seller_group_confirmation_id, seat_booking_id, seat_ordinal)` if a booking contains multiple Seats. Select only after Seat identity/granularity is approved; this does not constrain how many confirmations an Offer may have. |
| Review uniqueness by Order, Customer, and subject | Prevent duplicate reviews if policy requires it. | Do not add until review subject and repeat-review policy are approved. |

Do not add uniqueness on Product Offer → Seller Group Confirmation, Customer/Offer/Seat booking combinations, or settlement-per-Order until the respective cardinality/retry policies are decided. Idempotency uniqueness protects retries only; it must not prevent a Customer from making multiple valid bookings, separate legitimate payments, or distinct legitimate handovers.

## 7. Check Constraints

Recommended row-level constraints, subject to product-owner review:

- `product_offers.quantity_per_seat > 0`, `available_stock >= 0`, `minimum_seats >= 1`, `maximum_seats >= minimum_seats`, and `price_per_seat >= 0`.
- `product_offers.opening_stock_quantity >= 0` and `reserved_stock >= 0`.
- `seat_bookings.seat_count >= 1`; `order_seat_allocations.seat_count > 0` when present.
- `stock_movements` must record a nonzero stock delta for a movement. Do not constrain the relationship between `available_delta` and `reserved_delta` until supported movement types are approved.
- If an ordinal is selected to identify a Seat within a multi-Seat booking, `seat_ordinal` must be positive and within that booking's Seat count; the cross-row bound requires transaction validation. The Seat identity representation remains `PENDING DECISION`.
- Exactly one of `destination_agent_changes.customer_order_id` and `destination_agent_changes.seat_booking_id` must be present.
- `shipments.total_quantity >= 0`; Shipment-level and Order-level receiving quantities and handover quantities must be nonnegative.
- All financial amounts and allocations must be nonnegative if adjustments are represented separately. Whether negative ledger entries are needed for corrections is `PENDING DECISION`.
- `seller_reviews.rating BETWEEN 1 AND 5` (the rating scale is confirmed).
- `effective_to > effective_from` only if effective-dated configuration is approved.
- Account-role `role_code` is limited to the four established roles; this does not approve any role combination.
- Each role-specific profile's fixed `role_code` must match the corresponding `account_roles` row through its composite foreign key.

Avoid row checks for:

- Offer deadline ordering (the source distinguishes Offer Closing Date and Payment Deadline but does not establish a required order).
- `available_stock` versus `maximum_seats` arithmetic (the exact validation is pending).
- Payment completion from summed allocations, charge totals, or refund amounts (partial payment/refund rules and calculations are pending).
- Order-to-booking/Shipment cross-row quantity limits or Offer/Destination matching. These require transaction-level validation, a carefully designed composite-FK model, or a later-approved trigger.
- Status-specific transitions, until the status vocabularies and transition rules are approved.

## 8. Indexing Strategy

Indexes below are query-oriented proposals. Validate using actual API queries and PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` before launch.

1. **Foreign keys:** Add B-tree indexes on FK columns used for joins, deletion checks, and operational lookups, including profile/account, offer/seller/agent, booking/customer/offer, Order/customer/agent, Shipment/Offer/agent, allocation IDs, payment/charge, and dispute/review references. PostgreSQL does not automatically index FK columns.
2. **Account lookup:** Unique index on normalized mobile only if approved; otherwise a non-unique lookup index may be used. Normalization and uniqueness are pending.
3. **Offers:** `(seller_id, created_at DESC)` for Seller offer history; `(status_code, offer_closes_at)` only if status values and browse query shape are finalized. Consider a separate Product Type index only after taxonomy and filter use are known.
4. **Seat booking:** `(product_offer_id, status_code)` and `(customer_account_id, booked_at DESC)` for Offer inventory operations and Customer history. Status-based index selectivity requires measurement.
5. **Stock ledger:** `(product_offer_id, occurred_at)` and `(seat_booking_id)` for stock reconciliation and booking traceability; unique idempotency key only within an explicitly defined scope.
6. **Assignment, confirmation, receiving, and OTP history:** `(customer_order_id, changed_at)` and `(seat_booking_id, changed_at)` on `destination_agent_changes`; snapshot lookup by `seller_group_confirmation_id` and `seat_booking_id`; `(shipment_order_allocation_id, recorded_at)` and `(shipment_receiving_record_id)` on `order_receiving_records`; `(pickup_verification_id, attempted_at)` on `pickup_otp_attempts`.
7. **Orders:** `(customer_account_id, created_at DESC)`, `(destination_agent_id, status_code)`, and `(pickup_deadline_at)` for customer views and Agent pickup queues. Partial indexes by status are deferred until statuses are approved.
8. **Shipments:** The unique `(product_offer_id, destination_agent_id)` index also supports grouping lookup. Add `(destination_agent_id, status_code)` for receiving queues only after lifecycle values are defined.
9. **Shipment allocations:** `(shipment_id)` and `(customer_order_id)` to find allocations from either workflow direction.
10. **Transport cost:** `(shipment_id, recorded_at)` on `transport_cost_records` for cost review and reconciliation. Do not assume one cost record per Shipment.
11. **Payments and charges:** `(payer_account_id, created_at DESC)`, `(charge_id)` and `(payment_transaction_id)` on allocations, plus Agent/payment-record lookups as required by approved workflows.
12. **Charge configuration:** `(charge_configuration_id)` on `charges` and effective-date lookup on configurations if configuration versioning is approved.
13. **Finance operations:** `(status_code, created_at)` on payment/refund/settlement tables only after status vocabulary and reconciliation queries are approved.
14. **Disputes/issues:** `(customer_order_id, created_at DESC)` and `(status_code, created_at)` for Admin queues; exact status values remain pending.
15. **Reviews:** `(seller_id, created_at DESC)` for Seller review summaries. Do not add uniqueness until eligibility and repeat-review decisions are made.
16. **Audit/admin history:** `(target_type, target_id, occurred_at DESC)`, `(actor_account_id, occurred_at DESC)`, and `(correlation_id)` for traceability. Consider time partitioning only after volume and retention requirements are known.
17. **Geography/availability:** Index Agent area lookup columns and `(agent_id, starts_at, ends_at)` where used for availability filtering. An authoritative geographic model is pending.

Do not add speculative full-text, trigram, geospatial, or extension-backed indexes before search requirements and deployment support are decided.

## 9. Table Relationships

| Relationship | Proposed cardinality | Business/design status |
|---|---|---|
| Account ↔ role profile | One Account may map to multiple role assignments; a role assignment belongs to one Account. | Physical model supports multiplicity; which combinations are allowed is `PENDING DECISION`. |
| Seller → Product Offer | One Seller can create multiple Offers; each Offer has one Seller. | Confirmed. Seller approval must precede publishing; approval states are incomplete. |
| Agent → Collection Point | One Agent has one fixed Collection Point in the completed Agent setup. | Confirmed concept. The unique FK permits at most one point per Agent; mandatory participation is maintained by creating the Agent profile and required Collection Point in one backend transaction. Point reassignment/history and geographic authority remain `PENDING DECISION`. |
| Offer → Seat Booking | One Offer has multiple bookings; each booking refers to one Offer. | Confirmed. Whether a row is a multi-Seat booking or one Seat is pending. |
| Customer → Seat Booking | Customer can book multiple Seats; each booking belongs to one Customer. | Confirmed; duplicate booking policy is not specified. |
| Seller Group Confirmation → included active Seat snapshots | A confirmation snapshot records the active logical Seat Bookings included at confirmation time, regardless of payment status. | Proposed for preserving confirmation membership. Seat identity, confirmation cardinality, and retry behavior remain `PENDING DECISION`; payment status is not a confirmation condition. |
| Booking → Customer Order | Candidate many-to-many via `order_seat_allocations`. | Exact Order creation timing, split/combine rules, and allocation count are `PENDING DECISION`. |
| Offer + Destination Agent → Shipment | One Shipment per pair; same Offer/destination Orders are grouped. | Confirmed grouping. Lost Shipment, Partial Fulfillment, and Reshipment handling are pending. |
| Shipment ↔ Customer Order allocation | A Shipment may contain allocations for multiple individually identifiable Orders. | Confirmed; whether one Order can split across Shipments is pending. |
| Shipment-level receiving → Order-level receiving | A Shipment-level receiving record is retained, with proposed Order-level events linked through `shipment_order_allocations`. | Supports separate confirmation per Customer Order. Event cardinality, corrections, and partial-receipt handling remain `PENDING DECISION`; the Shipment grouping rule is unchanged. |
| Shipment → transport cost records | A Shipment may have one or more reported cost records in this proposal. | Record cardinality, cost evidence, and reconciliation are `PENDING DECISION`; do not infer a transport-cost formula. |
| Booking/Order → Destination Agent change history | Candidate `destination_agent_changes` rows reference exactly one booking or Order and preserve previous/new Agent, actor, time, and optional Admin action reference. | The authoritative current assignment level remains `PENDING DECISION`. Update that current assignment and append history atomically; post-confirmation changes require Admin approval. |
| Customer Order → Destination Agent | Each Order resolves to one current Destination Agent through the eventual authoritative assignment. | Whether the persisted authority is booking-level or Order-level remains `PENDING DECISION`; the two stored values must never act as independent authorities. |
| Charge ↔ Payment | Candidate many-to-many via `payment_allocations`. | Payment grouping and partial payments are `PENDING DECISION`. |
| Seller Platform Charge → handover → payment verification → Digital Receipt | Candidate optional `charges.seller_handover_record_id` association; payment allocations link charge and transaction; Digital Receipt references payment and Offer/Order context. | Per-Seat charge basis and the requirement to confirm the applicable charge before completing handover are confirmed. The FK is nullable and does not establish a mandatory charge-per-handover relationship or cardinality; the backend must enforce the gate using the approved charge mapping and verified evidence. Charge granularity, allocation/receipt cardinalities, and verification-event representation remain `PENDING DECISION`. |
| Order → Dispute | Proposed FK from each Dispute to one affected Order. | The rules require an affected Order; number of Disputes per Order is pending. |
| Order → settlement | Settlement eligibility is per completed Customer Order. | Confirmed eligibility basis; settlement row cardinality, attempts, and calculation remain pending. |
| Customer → Seller Review | Proposed Seller and Customer references. | Rating 1–5 after product receipt is confirmed; target, eligibility, and uniqueness are pending. |

### Destination Agent assignment alternatives

These are consequences of the unresolved assignment level, not a selection:

- **Booking-level authority:** `seat_bookings.destination_agent_id` is the current assignment. Orders associated with that booking derive their assignment from it or store an explicitly identified snapshot. A change is recorded against the booking; any stored Order snapshots and shipment grouping affected by the change must be updated consistently. This makes the booking's Seat allocations share its authoritative assignment unless a different mapping is approved.
- **Order-level authority:** `customer_orders.destination_agent_id` is the current assignment. The booking value is only the initial selection or a historical snapshot; Orders associated with a booking may have different current Agents if the approved Order formation allows it. Shipment grouping then follows each Order's authoritative assignment.

In either model, append the change history and update the one authoritative current value in the same transaction. A second stored value must be derived or an explicit snapshot, never an independently updated authority. Post-confirmation changes require Admin approval in either model. Assignment level and exact snapshot semantics remain `PENDING DECISION`.

## 10. Transaction and Data Integrity Strategy

These are technical recommendations, not business rules:

### Stock balance source and projections

- Treat `stock_movements` as the proposed authoritative event ledger. Its `available_delta` and `reserved_delta` record known transfers between stock that can be booked and stock reserved by Seat Bookings.
- At Offer creation, record the initial available quantity as an opening stock movement in the same transaction. `product_offers.opening_stock_quantity` is a preserved snapshot of this initial total, not a separately editable balance.
- Treat Offer creation and its opening movement as one idempotent transaction. A retried creation request must return the existing Offer/result rather than append another opening movement. A candidate partial unique constraint can allow at most one movement designated as the opening balance per Offer once the movement-type representation is approved; the idempotency-key scope and exact constraint remain `PENDING DECISION`.
- `product_offers.opening_stock_quantity` is the initial total offered; `available_stock` is quantity currently open to booking; `reserved_stock` is quantity represented as reserved by bookings. Current total stock may be derived from balance buckets only after all relevant movement types are approved. Do not assume that opening total always equals current available plus reserved after fulfillment, partial supply, or other unresolved events.
- `product_offers.available_stock` is the current available-to-book balance; `product_offers.reserved_stock` is the current reserved balance. These are transactionally maintained projections/cache fields, not independent sources of truth. They should be recomputable from the ledger's approved movement semantics and checked against it during reconciliation.
- The confirmed reservation movement is a decrease in available stock and increase in reserved stock; the confirmed release movement reverses those deltas. Do not infer additional bucket transitions or when a confirmed/fulfilled Seat stops counting as reserved. That lifecycle and the exact definition of current total stock remain `PENDING DECISION`.
- In one transaction, serialize bookings for an Offer (for example, lock its `product_offers` row), re-read the available balance and applicable booked-Seat count, verify both stock and Maximum Seats capacity, append the ledger event, update the cached balances, and insert the booking. Commit all operations together. A concurrent booking waits and rechecks the new values; it cannot pass a stale availability check.
- The Offer-row lock plus booking-count validation is the baseline anti-oversell recommendation. The exact active-Seat counting rule depends on unresolved Seat statuses; do not encode status-based counting before those states are approved.
- Use a unique scoped idempotency key for retried booking requests and stock movements. This prevents replay of the same operation, not a Customer making multiple distinct valid bookings.
- Reconciliation should detect a missing or duplicate opening movement and compare the initial movement and later approved deltas with the cached `available_stock`/`reserved_stock` projections. Do not silently repair balances from an assumed lifecycle; stock movement vocabulary, post-fulfillment balance semantics, and reconciliation ownership remain `PENDING DECISION`.

- **Seat reservation:** In one database transaction, lock or otherwise serialize changes for the relevant Offer; verify Maximum Seats and Available Stock; insert booking and reservation movement; update any stored inventory balance; commit all or none. Do not decrement stock without a corresponding committed booking.
- **Stock release:** Record the cancellation/expiry/confirmation event and release movement atomically with the booking state and stock balance update. Ensure retries are idempotent using an approved operation key or unique event reference.
- **Group Confirmation:** Serialize confirmation with booking changes, using a consistent lock order such as the Offer and applicable Seat Bookings. Select and snapshot the active bookings included in the confirmation atomically; prevent a concurrent booking or cancellation from changing the confirmed set. Seller Group Confirmation must not depend on payment status, and no booking-time payment is required. Product Price and Customer Platform Charge are paid in cash at pickup; Delivery Charge may be paid in cash during transport or at pickup. All applicable Customer-side Charges must be recorded and verified before Customer handover. Confirmation cardinality and retry/history behavior remain `PENDING DECISION`.
- **Seller approval:** Check approval state in the same backend-controlled operation that enables publishing. The exact status model is pending; a database trigger is not selected.
- **Seller inability to fulfill after confirmation:** Escalate the affected Offer/Order situation to Admin. Admin decides whether to hold or cancel the affected Offer/Order, or take another appropriate operational action. Record the Admin decision and related operational actions in the audit trail. Persist the decision, resulting operational update, and audit reference together in a backend transaction as a technical integrity recommendation. A problem affecting one Customer Order must not automatically stop or cancel other unaffected Customer Orders in the same Shipment. Any Refund requirement follows the future Refund Policy; eligibility, amount, and processing remain `PENDING DECISION`. Status names and detailed lifecycle handling remain pending.
- **Seller handover shortage:** Record the actual received quantity, photos, and relevant details for the affected Customer Order in an issue report linked to that Order and the Seller handover record. Escalate the Order to Admin and keep its fulfillment on hold until Admin decides. Other unaffected Orders in the same Shipment continue normally. Record the Admin decision and related operational actions in the audit trail. Do not infer automatic cancellation, replacement, refund, penalty, or financial adjustment. Expected-quantity sourcing, exact Order-to-handover mapping, status names, and release transitions remain `PENDING DECISION`.
- **Cash payment recording and verification:** In one backend transaction, persist the cash-payment record, approved charge allocation, responsible Agent identity, applicable verification result, and audit event. Use an approved operation identity for retries so the same cash-payment request is not recorded twice, while allowing distinct legitimate payments. Payment status vocabulary, verification steps, correction handling, key scope/retention, and allocation rules remain `PENDING DECISION`. Online Payment and provider callbacks are outside Pilot V1 and are not designed here.
- **Seller charge verification and handover completion:** In one backend transaction, lock/re-read the relevant Seller Platform Charge and cash-payment/allocation record, validate that the cash payment was recorded and verified under the applicable Agent workflow and belongs to the charge under approved allocation rules, then record handover completion and its audit event. `charges.seller_handover_record_id` is nullable, so it is an optional traceability link, not proof that every handover has a linked charge. The transaction must identify and validate the applicable per-Seat charge through the approved charge mapping; do not make the nullable FK mandatory or infer a one-to-one relationship. A retry with the same handover-completion operation key must return the existing result; distinct legitimate handovers must remain possible. Charge granularity, allocation cardinalities, key scope, and any partial-handover behavior remain `PENDING DECISION`. A foreign key alone does not enforce this cross-record gate.
- **Digital receipt issuance:** Issue a receipt from the cash-payment record verified under the applicable Agent workflow, and persist the receipt plus issuance audit event atomically where receipts are persisted. A repeated issuance request with the same scoped idempotency key must return the existing receipt rather than create a duplicate. The proposed `digital_receipts.idempotency_key` and unique scope are technical candidates; whether receipts are persisted, their payment cardinality, and the scope distinguishing a retry from a separate legitimate receipt remain `PENDING DECISION`.
- **Shipment construction:** Group all Orders for the same Offer + Destination Agent under the unique Shipment key. Resolve each Order's Agent using the eventual authoritative assignment level; any stored non-authoritative booking/Order value must be a defined synchronized snapshot or derived value. Validate each allocation references that Offer and destination. Use a transaction to avoid duplicate concurrent Shipments.
- **Receiving:** Retain Shipment-level receiving in `shipment_receiving_records`; create a separate `order_receiving_records` event for each Order allocation confirmed by the Destination Agent. In one transaction, validate that the allocation and Shipment-level receiving record refer to the same Shipment and Agent, and record the per-Order event. Receiving-event multiplicity, corrections, and partial receipt behavior remain `PENDING DECISION`.
- **Pickup:** Persist OTP verification and Order completion only after the backend validates required payments. The sequence among inspection, outstanding Delivery Charge payment, OTP, and completion remains `PENDING DECISION`.
- **Cross-row rules:** Use application transactions and row-level locking for current-state operations. Use deferred constraints/triggers only where justified and reviewed; do not encode unresolved business conditions in triggers.
- **Retry safety:** Use idempotency keys for externally retried or client-retried operations where operation scope and retention are decided. Do not treat this as a business duplicate-booking rule.
- **Historical records:** Prefer deactivation/archival and restrictive FKs over deleting financial or operational history. Retention and erasure requirements remain pending.
- **Account/profile integrity:** PostgreSQL can enforce one `account_roles` row per `(account_id, role_code)`, restrict role codes to the four established roles, and use each role-specific profile's fixed role code plus composite FK to ensure that its matching role row exists. A FK cannot by itself require a profile whenever a role row is inserted; create required role/profile records in one backend transaction or consider a reviewed deferred constraint trigger. Do not introduce any new role combinations.
- **Agent Collection Point integrity:** `agent_collection_points.agent_id NOT NULL UNIQUE` ensures that each Collection Point belongs to one Agent and limits each Agent to at most one point, but it does not ensure every Agent has a point. If the confirmed fixed-Collection-Point-per-Agent participation is mandatory, create the Agent profile and its required Collection Point atomically in one backend transaction so a successfully created Agent cannot be left without its point. A deferred database constraint trigger is an alternative only if database-enforced reverse participation is later required and reviewed; no such trigger is proposed.
- **Authorization and approval:** Role combinations and permissions remain `PENDING DECISION`; backend authorization must consult only an approved role/permission policy. Seller approval before publishing requires a backend transaction check against the approved Seller decision; role/profile FKs do not prove Seller approval.
- **Destination Agent history:** Keep one designated current-assignment field authoritative—on the booking or Order, as decided—and append a `destination_agent_changes` row in the same transaction for every change. Lock the target, verify the recorded previous Agent matches its current value, update the authoritative field, and append the new Agent, actor, timestamp, and applicable Admin-action reference atomically. If the other record also stores an Agent, treat it only as a clearly defined derived value or snapshot and synchronize it in that transaction; do not allow two unsynchronized authorities. Pre-confirmation changes must pass coverage/availability checks. Post-confirmation changes require Admin approval: validate the Admin actor and approval action before committing the change. The FK only proves that referenced rows exist; it does not prove the actor's permission or approval. Assignment authority, snapshot semantics, and approval-reference rules remain `PENDING DECISION`.
- **Pickup OTP:** Create a `pickup_verifications` row when issuing a challenge, with its issuance and expiry timestamps and either a keyed secret hash or provider verification reference. Record every attempt in `pickup_otp_attempts`; never persist the submitted OTP. On successful validation, atomically mark the challenge consumed and record the successful attempt while completing the permitted handover operation. A row lock/conditional update prevents two concurrent requests from consuming the same challenge. Expiration duration, attempt limit, resend/supersession behavior, and whether multiple challenges may be valid remain `PENDING DECISION`.

### Cross-record integrity checks requiring backend transactions

Ordinary foreign keys prove that referenced rows exist; they do not prove these records describe the same business transaction. Validate the following together in the relevant atomic operation:

- The Seller on `seller_group_confirmations` is the Seller who owns its Product Offer.
- The Seller and Collection Agent on `seller_handover_records` match the Seller and selected Collection Agent on the Product Offer.
- A Seller handover shortage report references the correct handover and affected Customer Order for the same Offer under the approved Order/Seat mapping; the recorded actual quantity and evidence describe that handover. The affected Order remains on hold until the Admin decision, and other Orders are not automatically changed.
- Each `shipment_order_allocations` row's Order belongs to the Shipment's Product Offer and Destination Agent, through the final approved Order/Seat mapping.
- A payment's payer and allocations match the charge's payer and approved business subject. A Digital Receipt's Offer/Order/handover context must match the charge context reached through its payment allocations.
- Seller Group Confirmation may include active Seat Bookings independently of Customer payment status. Do not require, inspect, or snapshot payment-allocation evidence to qualify an active booking for confirmation. Customer-side cash payment is a separate fulfillment operation: Product Price and Customer Platform Charge are paid at pickup; Delivery Charge may be paid during transport or at pickup. All applicable unpaid Customer-side Charges must be collected, recorded, and verified before product handover. The Seller Platform Charge paid at Seller-to-Collection-Agent handover is a separate obligation and must not be treated as Customer payment.

The exact charge and payment allocation rules, Seller Group Confirmation cardinality, Seat identity, and Order/Shipment mapping remain `PENDING DECISION`; these validations must not be used to select among them.

## 11. Financial Data Consistency

- Store money only as `NUMERIC`, not floating-point. `NUMERIC(19,4)` is a technical proposal; currency minor-unit precision and rounding remain `PENDING DECISION`.
- Store `currency_code` on monetary facts. BDT is the marketplace context, but an exclusive BDT-only rule is not established; do not set a default currency until approved.
- Keep Product Price, Customer Platform Charge, Delivery Charge, Seller Platform Charge, payment transactions, refund records, and Seller settlements distinguishable.
- Product Price and Customer Platform Charge are paid together at pickup; Delivery Charge is separately tracked. Required Customer-side payment must be completed and verified before product handover. The exact number of charge/payment rows and their allocation cardinalities remain pending.
- Customer and Seller Platform Charges are fixed per Seat. Amount values, applicable configuration versions, tax/withholding, and the Seller charge's persisted subject are pending.
- **Seller Platform Charge → handover → payment verification → receipt:** Represent the Seller Platform Charge as a separate cash obligation related to the Seller and relevant Offer/booking/Order. `charges.seller_handover_record_id` is a nullable optional traceability FK; it does not assert that every handover has a linked charge or establish the charge/handover cardinality. The charge is fixed per Seat. `payment_allocations` links its charge to a `payment_transactions` record. In one backend transaction, validate that the cash payment was recorded and verified by the responsible Agent under the applicable workflow and matches the applicable charge under the approved mapping, then complete the Seller handover and record the audit event. A retry of the same handover-completion request must resolve to its existing operation result; it must not block a distinct legitimate handover. The charge-confirmation gate is a backend cross-record check, not a mandatory FK/cardinality. The `digital_receipts` row references the confirmed payment and carries the related Offer/Order reference required for the Seller receipt. No new cash custody or fund-flow rule is implied.
- The database design must preserve the per-Seat basis even if the physical model later aggregates a booking's charges. Whether there is one charge row per Seat or an aggregate row with an explicit Seat count, and how the row maps to a booking with multiple Seats, remain `PENDING DECISION`. Do not calculate a charge amount here.
- **Cash payment recording retries:** `payment_transactions.idempotency_key` is a candidate request identity. In one transaction, accept a previously unseen identity, persist its cash-payment record/allocation and Agent verification evidence, update applicable state, and append an `audit_events` entry. If the same payment-recording request is retried, detect it using the approved unique scope and return/reference the existing result rather than recording the same operation twice. Keep distinct legitimate payments recordable. Key scope, verification semantics, retention, and duplicate-payment resolution remain `PENDING DECISION`.
- **Digital receipt retries:** Persist receipt issuance and its audit event atomically when persistence is selected. `receipt_number` protects identifier uniqueness; the proposed receipt idempotency key protects a retried issuance only after its scope is approved. A retry of the same issuance operation returns/references the prior receipt; separate legitimate receipts remain possible if permitted by the pending receipt/payment cardinality. The proposed `digital_receipts.payment_transaction_id` is a provisional single-transaction reference, not an approved receipt-to-payment cardinality. Whether a receipt may reference one or multiple Payment Transactions remains `PENDING DECISION`; an approved multi-transaction model may require a junction table or another mapping. Do not add a uniqueness constraint or otherwise finalize that cardinality.
- Do not add a uniqueness constraint allowing only one payment per charge. Whether multiple payments can apply to one charge, or one payment can cover multiple charges, is `PENDING DECISION`.
- **Customer Delivery Charge estimation:** `BUSINESS_SPECIFICATION.md` Section 8.2 says estimated transport cost depends on Product Type and Quantity, is not an equal split by Customer, and uses Admin-configured estimation rules and a maximum limit. This concerns the estimated charge presented to the Customer; it does not establish that the charge-estimation calculation is the same as allocation of actual transport cost. The estimation methodology, configuration model, and maximum-limit application remain `PENDING DECISION`. Do not charge the Customer above the configured maximum or demand extra when actual transport cost is higher.
- **Actual local transport cost allocation:** The confirmed allocation basis is Product Type and Quantity. Its exact calculation formula remains `PENDING DECISION`. Keep actual transport cost distinct from the estimated/collected Customer Delivery Charge; do not infer that the allocation formula also calculates the Customer's estimated charge.
- Where a Delivery Charge is tied to a configuration version, compare its amount with that version's maximum inside the charge-creation transaction. A normal row-level `CHECK` cannot validate a value in another table; whether to snapshot the maximum or retain immutable configuration versions is `PENDING DECISION`.
- Capture actual local transport cost separately from Delivery Charge collection. Comparing totals is a confirmed business operation; the cost-entry cardinality, evidence, and reconciliation are `PENDING DECISION`. Apply the confirmed Product Type + Quantity allocation basis to actual transport cost only; the exact allocation formula remains pending.
- Compare collected Delivery Charges with actual Shipment cost through Order-to-Shipment allocations where the final cardinality permits; otherwise an explicit Shipment-to-charge allocation is an alternative. The aggregation level and allocation relationship remain `PENDING DECISION`.
- Pilot V1 payments are cash-only. Product Price and Customer Platform Charge are paid together at pickup; Delivery Charge may be paid during transport or at pickup; Seller Platform Charge is paid in cash at Seller-to-Collection-Agent handover. The responsible Agent records and verifies each payment under the applicable workflow. Cash custody and remittance remain `PENDING DECISION`. Online Payment and its provider integration/verification workflow are outside Pilot V1.
- Refund is a future feature. The candidate `refunds` table is retained for future design; it should record an approved amount, not calculate one from assumed policy. Refund components, eligibility, full/partial behavior, payment linkage, timing, retries, and reconciliation remain `PENDING DECISION`.
- Seller settlement eligibility is per completed Customer Order. Do not calculate net settlement, deductions, schedule, or payout state beyond approved rules.
- Use append-only adjustments or explicit correction records rather than silently overwriting settled financial facts; whether a ledger is required and how to reconcile remain pending.
- Reconciliation should compare recorded cash, charges, refunds, transport cost, and settlements. Exact reconciliation rules and ownership are `PENDING DECISION`.

## 12. Shipment and Order Data Integrity

- Keep `customer_orders` independently addressable; a shared Shipment must not replace or merge Order identities.
- Enforce `UNIQUE (product_offer_id, destination_agent_id)` on `shipments` as the physical expression of the confirmed grouping rule.
- Keep each Order's product allocation in `shipment_order_allocations`; do not create separate fulfillment tables for Individual Purchase and Group Buying.
- The Collection Agent creates the Shipment and arranges local transport; the Destination Agent records receipt and confirms each Customer Order separately. Store the responsible Agent function through actor references, not separate Agent roles.
- Preserve both levels of receipt evidence: `shipment_receiving_records` records Shipment-level receiving/inspection, while `order_receiving_records` records the Destination Agent's receipt confirmation for a particular `shipment_order_allocation_id`. The allocation identifies the Customer Order and Shipment; `shipment_receiving_record_id` links the Order-level event to its Shipment-level receiving context. Validate in one transaction that the allocation and parent receiving record belong to the same Shipment and Agent. The proposed event table does not change the confirmed one-Shipment-per-Product-Offer-plus-Destination-Agent rule. Event multiplicity, corrections, and partial receipt handling remain `PENDING DECISION`.
- An issue affecting one Customer Order must link to that Order and must not automatically block, stop, or cancel other unaffected Orders in the Shipment. For a Seller handover shortage, link the actual received quantity and evidence to the affected Order and handover; keep that Order on hold until Admin decides, and record the decision/actions in the audit trail. When Seller cannot fulfill after confirmation, route the affected Offer/Order to Admin for the confirmed hold/cancel/other-action decision.
- Validate Offer and Destination Agent consistency across Shipment and allocations within a transaction. The exact composite key strategy depends on the final Order/Seat/Shipment cardinalities.
- An Order containing multiple Offers, allocation splitting, short receipt, or partial fulfillment cannot be finalized until the associated pending rules are decided.
- Lost Shipment, Partial Fulfillment, and Reshipment are `PENDING DECISION`. Do not create a replacement shipment flow or weaken the confirmed uniqueness constraint in this proposal.
- Pickup requires Order ID and OTP verification, and completion requires all required payments verified. `pickup_verifications` represents issuance/challenge records with issued/expiry/consumed times; `pickup_otp_attempts` preserves each attempt without the submitted code. A successful challenge is consumed atomically to prevent replay. Do not store plaintext OTP values. Expiration duration, attempt limit, retry/resend invalidation, provider/hash strategy, and retention remain `PENDING DECISION`.
- Pickup Deadline passing does not automatically cancel an Order. Preserve reminder/escalation and Admin decision history without inventing post-deadline outcomes.

## 13. Audit and Operational History

The product-owner requirements for this design request auditability of important financial and operational events. The following are proposed technical mechanisms, not a claim that the source documents finalized an audit policy:

- `admin_actions` records Admin decisions such as Seller approval, cancellation requests, Dispute outcomes, future Refund decisions, penalties, and configuration changes, with actor, target, time, and rationale where collected. For Seller inability to fulfill after confirmation or a Seller handover shortage, record the Admin decision and related operational actions.
- `audit_events` records important create/change/verification events for Offers, Seat reservations/releases, Seller Group Confirmation and its included-Seat snapshot, Agent-recorded cash payments and their verification, receipts, Seller handovers, per-Order Seller handover shortage quantities and evidence, Shipments, Shipment- and Order-level receiving, pickup OTP verification, disputes, future refunds, settlements, and Admin decisions/actions for Seller inability to fulfill or handover shortages.
- Keep audit data append-oriented. Restrict updates/deletes through database permissions; corrections should be represented as additional events where the approved model permits.
- Treat `seller_group_confirmation_seats` as a write-once snapshot of booking/Seat membership at confirmation time. Payment facts are recorded and verified separately at pickup; they do not determine confirmation membership.
- Avoid copying secrets, full payment credentials, OTPs, or unnecessary personal data into audit payloads.
- Keep domain records (for example payment and receipt) authoritative; audit events supplement them and are not substitutes.
- Define mandatory event list, audit actor model, retention, read permissions, redaction, legal/privacy requirements, and correction procedure before implementation. These remain `PENDING DECISION`.

## 14. Table-Level ERD

The diagram shows proposed table groups and key relationships, not every column or a finalized FK set. Relationships and cardinalities affected by pending decisions are proposals only; see Section 15. `media_links`, `admin_actions`, and `audit_events` use polymorphic targets as described above. `AGENT_PROFILES ||--|| AGENT_COLLECTION_POINTS` represents the intended fixed, mandatory Collection Point per Agent; the `NOT NULL UNIQUE` FK alone only enforces at-most-one point per Agent. Required Agent profile and Collection Point creation is therefore an atomic backend operation, as described in Section 10.

```mermaid
erDiagram
    ACCOUNTS ||--o{ ACCOUNT_ROLES : assigned
    ACCOUNTS ||--o| CUSTOMER_PROFILES : profile
    ACCOUNTS ||--o| SELLER_PROFILES : profile
    ACCOUNTS ||--o| AGENT_PROFILES : profile
    ACCOUNT_ROLES ||--o| CUSTOMER_PROFILES : matching_role
    ACCOUNT_ROLES ||--o| SELLER_PROFILES : matching_role
    ACCOUNT_ROLES ||--o| AGENT_PROFILES : matching_role
    AGENT_PROFILES ||--|| AGENT_COLLECTION_POINTS : fixed_point
    AGENT_PROFILES ||--o{ AGENT_COVERAGE_AREAS : covers
    AGENT_PROFILES ||--o{ AGENT_AVAILABILITY : availability
    CUSTOMER_PROFILES ||--o{ CUSTOMER_LOCATIONS : maintains

    SELLER_PROFILES ||--o{ PRODUCT_OFFERS : creates
    AGENT_PROFILES ||--o{ PRODUCT_OFFERS : selected_collection_agent
    PRODUCT_OFFERS ||--o{ SEAT_BOOKINGS : offered_for
    CUSTOMER_PROFILES ||--o{ SEAT_BOOKINGS : books
    AGENT_PROFILES ||--o{ SEAT_BOOKINGS : booking_assignment_or_snapshot
    PRODUCT_OFFERS ||--o{ STOCK_MOVEMENTS : stock_history
    SEAT_BOOKINGS o|--o{ STOCK_MOVEMENTS : reserve_release
    CUSTOMER_PROFILES ||--o{ CUSTOMER_ORDERS : places
    CUSTOMER_ORDERS ||--o{ ORDER_SEAT_ALLOCATIONS : allocates
    SEAT_BOOKINGS ||--o{ ORDER_SEAT_ALLOCATIONS : allocated_to
    AGENT_PROFILES ||--o{ CUSTOMER_ORDERS : order_assignment_or_snapshot
    SELLER_GROUP_CONFIRMATIONS ||--o{ SELLER_GROUP_CONFIRMATION_SEATS : included_seat_snapshot
    SEAT_BOOKINGS ||--o{ SELLER_GROUP_CONFIRMATION_SEATS : source_booking
    CUSTOMER_ORDERS ||--o{ DESTINATION_AGENT_CHANGES : assignment_history
    SEAT_BOOKINGS ||--o{ DESTINATION_AGENT_CHANGES : assignment_history
    AGENT_PROFILES ||--o{ DESTINATION_AGENT_CHANGES : old_or_new_agent
    ADMIN_ACTIONS o|--o{ DESTINATION_AGENT_CHANGES : optional_approval_reference

    PRODUCT_OFFERS ||--o{ SHIPMENTS : grouped_by_offer
    AGENT_PROFILES ||--o{ SHIPMENTS : destination_agent
    SHIPMENTS ||--o{ SHIPMENT_ORDER_ALLOCATIONS : includes
    SHIPMENTS ||--o{ TRANSPORT_COST_RECORDS : reported_cost
    CUSTOMER_ORDERS ||--o{ SHIPMENT_ORDER_ALLOCATIONS : individually_identified
    ORDER_SEAT_ALLOCATIONS o|--o{ SHIPMENT_ORDER_ALLOCATIONS : allocation_detail
    PRODUCT_OFFERS ||--o{ SELLER_HANDOVER_RECORDS : handed_over
    AGENT_PROFILES ||--o{ SELLER_HANDOVER_RECORDS : collection_function
    SHIPMENTS ||--o{ SHIPMENT_RECEIVING_RECORDS : received
    AGENT_PROFILES ||--o{ SHIPMENT_RECEIVING_RECORDS : destination_function
    SHIPMENT_RECEIVING_RECORDS ||--o{ ORDER_RECEIVING_RECORDS : order_receiving_context
    SHIPMENT_ORDER_ALLOCATIONS ||--o{ ORDER_RECEIVING_RECORDS : allocated_order
    CUSTOMER_ORDERS ||--o{ PICKUP_VERIFICATIONS : otp_pickup
    PICKUP_VERIFICATIONS ||--o{ PICKUP_OTP_ATTEMPTS : attempt_history

    ACCOUNTS ||--o{ CHARGES : payer
    CHARGE_CONFIGURATIONS o|--o{ CHARGES : applied_configuration
    SELLER_HANDOVER_RECORDS o|--o{ CHARGES : optional_handover_charge_reference
    CUSTOMER_ORDERS o|--o{ CHARGES : charge_subject
    SEAT_BOOKINGS o|--o{ CHARGES : charge_subject
    PAYMENT_TRANSACTIONS ||--o{ PAYMENT_ALLOCATIONS : allocated
    CHARGES ||--o{ PAYMENT_ALLOCATIONS : paid_by
    CHARGES o|--o{ REFUNDS : refunded
    CUSTOMER_ORDERS o|--o{ REFUNDS : refund_case
    PAYMENT_TRANSACTIONS o|--o{ REFUNDS : original_payment
    SELLER_PROFILES ||--o{ SELLER_SETTLEMENTS : paid_to
    CUSTOMER_ORDERS ||--o{ SELLER_SETTLEMENTS : eligibility_basis

    CUSTOMER_ORDERS ||--o{ DISPUTES : affected_order
    CUSTOMER_ORDERS o|--o{ OPERATIONAL_ISSUE_REPORTS : may_be_affected
    SHIPMENTS o|--o{ OPERATIONAL_ISSUE_REPORTS : may_be_affected
    CUSTOMER_PROFILES ||--o{ SELLER_REVIEWS : writes
    SELLER_PROFILES ||--o{ SELLER_REVIEWS : reviewed
    MEDIA_ASSETS ||--o{ MEDIA_LINKS : attached
```

`CHARGE_CONFIGURATIONS`, `ADMIN_ACTIONS`, and `AUDIT_EVENTS` have polymorphic or administrative relationships not fully represented by Mermaid foreign-key edges. The ERD does not decide unresolved multiplicities. One-to-one profile relationships are candidate representations; Seller Group Confirmation cardinality is intentionally omitted and remains `PENDING DECISION`.

`seller_group_confirmations.product_offer_id` references `product_offers.id`, but the Offer-to-confirmation cardinality is deliberately omitted from the diagram because it is `PENDING DECISION`. No maximum-cardinality or uniqueness rule is implied. The included-Seat snapshot records confirmation membership only; it has no payment-evidence relationship because payment status does not qualify or disqualify a booking for confirmation. Each Order-level receiving record reaches its Customer Order and Shipment through `shipment_order_allocations` and retains its Shipment-level receiving context through `shipment_receiving_records`.

The proposed `digital_receipts.payment_transaction_id` reference is not shown as a cardinality edge because the receipt-to-payment relationship remains `PENDING DECISION`. If an approved model allows one receipt to reference multiple Payment Transactions, a junction table or another mapping may be needed; no such model is selected here.

The optional ERD edge between `seller_handover_records` and `charges` reflects nullable `charges.seller_handover_record_id`; it does not imply a required Seller charge for every handover or a mandatory charge/handover cardinality. The business requirement that the applicable per-Seat Seller Platform Charge be confirmed before handover completion is enforced by the backend transaction described in Sections 10–11, not by this FK. The Agent-to-booking and Agent-to-Order edges show candidate stored references; only one eventual assignment level may be authoritative, and the other value, if retained, must be a defined synchronized snapshot or derived value. The `destination_agent_changes` edges identify possible history targets; they do not make booking and Order assignments independent authorities.

## 15. Pending Decisions and Assumptions

### Pending decisions affecting the physical model

| Decision | Affected design | Handling in this proposal |
|---|---|---|
| Whether an Account may hold multiple roles and which combinations are permitted | `accounts`, `account_roles`, role-specific profiles, permissions | PostgreSQL can enforce matching profile-to-role rows; allowed role combinations and whether every role requires a profile remain `PENDING DECISION`. |
| Mobile number normalization, uniqueness, and account recovery | `accounts` unique index and registration flow | No uniqueness constraint is approved; decide before deployment. |
| Seller/Agent/Admin authentication and full lifecycle | Profiles, role assignments, audit actor | Only confirmed identity requirements are represented; statuses and verification history remain pending. |
| Seller approval status vocabulary and history | `seller_profiles`, `admin_actions`, `audit_events` | Approval marker fields are proposals; do not invent states or rejection/resubmission transitions. |
| Product Type taxonomy and category model | `product_offers`, indexes, configuration | Product Type is a field; exact taxonomy/catalog remains pending. |
| Product units and quantity precision | `product_offers`, stock, Shipment allocation | Numeric precision and unit names are proposals; final product standards remain pending. |
| Offer changes after booking and transaction snapshots | `product_offers`, bookings, Orders | Offer version/snapshot table is not selected; preserve historical terms after decision. |
| Stock balance lifecycle and Offer stock versus Maximum Seats validation | `product_offers`, `stock_movements`, `seat_bookings` | Ledger is proposed as source of truth and Offer balance fields as projections; initial total versus reserved/available after fulfillment, active-Seat counting, and cross-row validation remain pending. |
| Seat record granularity and stable Seat identity | `seat_bookings`, `seller_group_confirmation_seats`, allocations | A confirmation snapshot needs a stable reference for each included Seat. A multi-Seat booking may use a booking-local ordinal; a one-row-per-Seat model may use the booking row itself. The authoritative representation and uniqueness key remain `PENDING DECISION`. |
| Seller Group Confirmation cardinality and retry/history semantics | `seller_group_confirmations`, `seller_group_confirmation_seats`, `audit_events` | The Offer-to-confirmation cardinality is not represented by an ERD edge or unique constraint. Whether confirmation is one successful record per Offer or supports multiple historical records/attempts remains `PENDING DECISION`. The included-Seat snapshot records membership independently of payment status. |
| Purpose/effect of Payment Deadline | `product_offers`, `seat_bookings` | Product Price and Customer Platform Charge are paid in cash at pickup; Delivery Charge may be paid in cash during transport or at pickup. Payment does not gate Seller Group Confirmation. The retained Payment Deadline's effect on active bookings remains `PENDING DECISION`. |
| Customer cash payment | `charges`, `payment_transactions`, `payment_allocations`, `customer_orders` | Product Price and Customer Platform Charge are paid together in cash at pickup; Delivery Charge may be paid in cash during transport or at pickup. The responsible Agent records and verifies each payment before handover. Charge mapping, transaction/allocation cardinalities, cash verification details, and custody remain `PENDING DECISION`. Seller Platform Charge is separately paid in cash at Seller handover. Online Payment is outside Pilot V1. |
| Exact Order creation and Order-to-Seat cardinality | `customer_orders`, `order_seat_allocations` | Association is proposed; timing and split/combine rules remain pending. |
| Destination Agent attachment and change history | `seat_bookings`, `customer_orders`, `destination_agent_changes`, Shipment grouping | Booking-level versus Order-level authority remains `PENDING DECISION`. The selected current assignment and appended history must update atomically; any non-authoritative duplicate is only a defined snapshot/derived value. Post-confirmation changes require Admin approval; permission and approval-reference validation remain backend responsibilities. |
| Shipment exceptions | `shipments`, `shipment_order_allocations` | Keep one Shipment per Offer + Destination Agent. Lost Shipment, Partial Fulfillment, and Reshipment handling are all `PENDING DECISION`. |
| Order-level receiving event history and idempotency | `shipment_receiving_records`, `order_receiving_records`, `shipment_order_allocations` | Shipment-level receipt and per-Order receipt events are represented separately. Event cardinality, correction, idempotency scope, and partial receipt handling remain `PENDING DECISION`. |
| Seller handover shortage reporting and Admin decision lifecycle | `seller_handover_records`, `operational_issue_reports`, `customer_orders`, `media_links`, `admin_actions`, `audit_events` | Actual quantity/evidence recording per affected Order, escalation, hold pending Admin decision, unaffected Order continuity, and audit capture are confirmed. Expected-quantity source, Order-to-handover mapping, report multiplicity, Admin's specific resolution, status/release transitions, and any cancellation/replacement/refund/penalty/financial adjustment remain `PENDING DECISION`; no automatic outcome is proposed. |
| Full status vocabularies and event histories | Offer, Seat, Order, Shipment, payment, refund, dispute | No enum values or transition constraints are defined. |
| Charge subject, per-Seat Seller charge granularity, payment allocation, and partial payment rules | `charges`, `payment_transactions`, `payment_allocations`, `seller_handover_records` | Join table accommodates possibilities but approves none of them; preserve per-Seat basis without choosing per-Seat rows versus booking aggregation. |
| Cash payment recording, handover, receiving, and receipt idempotency scopes | `payment_transactions`, `seller_handover_records`, `order_receiving_records`, `digital_receipts`, `audit_events` | Candidate operation keys prevent replay only within approved scopes. Scope, retention, cash verification semantics, and duplicate resolution remain `PENDING DECISION`; do not reject distinct legitimate payments or handovers. |
| Receipt-to-payment cardinality | `digital_receipts`, `payment_transactions`, possible future mapping table | `digital_receipts.payment_transaction_id` is a provisional candidate reference only. Whether one receipt references one or multiple Payment Transactions remains `PENDING DECISION`; a future approved multi-transaction model may require a junction table or another mapping. No cardinality or uniqueness constraint is selected. |
| Opening-stock movement uniqueness and reconciliation ownership | `product_offers`, `stock_movements` | Offer creation is proposed as atomic/idempotent with one opening movement; movement-type representation, unique-key scope, reconciliation procedure, and responsible module remain `PENDING DECISION`. |
| OTP expiration, attempts, and resend behavior | `pickup_verifications`, `pickup_otp_attempts` | Store issuance/expiry/consumption and attempt history without plaintext OTP; duration, limit, and challenge invalidation rules are pending. |
| Customer Delivery Charge estimation and actual transport cost allocation | `charge_configurations`, `charges`, `transport_cost_records`, Shipment allocations | Source Section 8.2 says estimated transport cost depends on Product Type and Quantity and that Admin configures estimation rules and a maximum; the estimation methodology/configuration remain `PENDING DECISION`. Separately, Product Type + Quantity is the confirmed basis for allocating actual transport cost, with exact formula `PENDING DECISION`. Do not assume the two calculations are the same. |
| Delivery Charge maximum validation and actual-cost comparison grouping | `charges`, `charge_configurations`, `transport_cost_records`, Shipment allocations | Validate against the applicable maximum; exact configuration snapshot, charge-to-Shipment mapping, and comparison aggregation are pending. |
| Future Refund feature | `refunds`, charges, payments | Retain candidate records for future design. Refund amount, eligibility, method, timing, payment linkage, and processing remain `PENDING DECISION`. |
| Cash custody/remittance and reconciliation | Payments, receipts, settlements, audit | No cash-flow or ledger model is selected. |
| Seller settlement formula, schedule, retry/adjustment behavior | `seller_settlements` | Per-Order eligibility is represented; amounts, uniqueness, and payout lifecycle are pending. |
| Actual transport cost entry cardinality and reconciliation | `transport_cost_records`, Delivery Charges, audit | Store reported actual costs without defining the allocation formula, cash custody, or reconciliation rules. |
| Currency, tax, withholding, precision, and rounding | All financial tables | `NUMERIC(19,4)` and currency code are technical proposals; BDT-only and tax treatment are not assumed. |
| Seller review target, duplicate policy, and moderation | `seller_reviews` | 1–5 scale is enforced as confirmed; subject/eligibility/uniqueness remain pending. |
| Media storage, evidence access, and retention | `media_assets`, `media_links` | Provider and retention are not selected; typed link tables are an alternative to polymorphic references. |
| Admin permissions and audit policy | `admin_actions`, `audit_events` | Auditability is proposed per the current design request; mandatory event scope, access, retention, and corrections remain pending. |
| Geography, Collection Point history, and Agent availability model | Agent and Customer location tables | The fixed Collection Point per Agent is retained; mandatory profile/point creation is enforced by an atomic backend operation in this proposal. Point reassignment/history, geographic authority, authoritative levels, and schedule rules remain `PENDING DECISION`. |

### Assumptions and technical proposals (not business decisions)

- UUID identifiers, `snake_case`, PostgreSQL `NUMERIC`, and `TIMESTAMPTZ` are technical proposals.
- The 39-table baseline is a candidate decomposition; tables can be combined/split after pending decisions. The two added candidates are `seller_group_confirmation_seats` and `order_receiving_records`.
- `account_roles` is designed to represent multiple role memberships, but does not grant any role combination.
- Booking-level `seat_count` is shown as one viable storage option, not a decision on Seat granularity. The confirmation snapshot's booking-local ordinal is an alternative technical reference only; its stable identity/key is pending.
- A unique Shipment key enforces the confirmed grouping rule; any exception model must be reviewed against the unresolved reshipment cases before implementation.
- Financial join tables are intentionally flexible because charge/payment cardinalities are unresolved; their flexibility does not approve partial payment or cross-charge payment.
- Audit and Admin action records are proposed to meet the requested auditability objective; their exact policy remains pending.
- No table is proposed for Resellers, Seat Transfer, a separate Delivery Partner, home delivery, Customer Product Requests in Pilot V1, or marketplace AI.

### Source-document inconsistencies and gaps

The following two conflicts remain **`PENDING SOURCE DOCUMENT REVIEW`**. This proposal preserves them and does not resolve or modify the source documents.

1. **`PENDING SOURCE DOCUMENT REVIEW` — Future Refund policy wording:** The business specification contains different refund-component statements for cancellation and Seller-failure cases. `BUSINESS_WORKFLOWS.md` and `STATE_TRANSITIONS.md` now identify Refund processing as future scope and do not select between those policy statements. Do not infer refund components or implement refund processing before the policy is reviewed.
2. **`PENDING SOURCE DOCUMENT REVIEW` — Approval status mismatch:** `ARCHITECTURE_DESIGN.md` states “Approved for Database Design,” while `BUSINESS_SPECIFICATION.md` Section 18 still marks Architecture Approval as `PENDING`. This proposal does not change either document's status or authorize implementation.
3. **Duplicate transport allocation text:** `BUSINESS_SPECIFICATION.md` repeats the Product Type + Quantity allocation basis and pending formula in Section 8.3. This is editorial duplication, not a conflicting rule.
4. **Role multiplicity is unresolved:** The requested physical capability for multiple roles is conditional (“where permitted”); source documents do not state which role combinations are allowed. The schema therefore supports assignment rows without granting combinations.
5. **Shipment exceptions are unresolved:** The confirmed one-Shipment grouping rule exists alongside pending lost, partial, and reshipment behavior. The proposed unique constraint reflects the confirmed rule, but exception handling must be decided before finalizing shipment constraints.

These source-document conflicts and gaps are documented for review; unresolved business rules remain pending and are not silently reconciled by this physical proposal.
