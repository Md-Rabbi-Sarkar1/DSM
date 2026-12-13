# PILOT V1 DATABASE SCHEMA IMPLEMENTATION PLAN

**Prepared:** 2026-12-13
**Phase:** 4 — planning only
**Decision boundary:** This report is a design plan, not approval to implement database models, migrations, or business behavior.

## 1. Executive Summary

The repository is a clean Git worktree on `main`. Phase 3 is committed as `3c3750f` (`feat(api): add Prisma and PostgreSQL database foundation`). The seven requested design documents are at the repository root, not in `docs/`. `FINAL_DESIGN_READINESS_REPORT.md` is also present and was reviewed.

The existing Prisma 7.10.1 configuration is valid and the schema intentionally contains only the PostgreSQL provider and generator; it has no business models. This plan therefore makes no schema or migration changes.

The physical design proposes 39 candidate tables. It contains useful structures for preserving per-Order identity, stock movements, Seller Group Confirmation membership snapshots, Shipment- and Order-level receiving, cash-payment allocations, and operational evidence. The table decomposition is a **technical proposal**, not a confirmed business requirement.

Several relationships and financial policies remain unresolved and materially affect primary/foreign keys, unique constraints, and transaction logic. In particular, account-role multiplicity, Seat/Order mapping, authoritative Destination Agent assignment, charge/payment mapping, receipt/payment cardinality, Shipment exceptions, and full lifecycle statuses cannot safely be finalized. Two consistency issues need explicit handling:

1. The existing final-readiness report is stale on Cash-Booked Seat eligibility. Current business documents say Seller Group Confirmation is independent of payment and permits active bookings without booking-time payment.
2. `PHYSICAL_DATABASE_DESIGN.md` still lists `digital_receipts.payment_transaction_id NOT NULL` even though its prose leaves receipt-to-payment cardinality pending. The column therefore remains only a provisional candidate and must not be copied as an approved cardinality.

**Verdict:** Ready as a planning artifact; **not ready for Prisma model implementation** until the affected decisions below are approved or explicitly deferred with the relevant feature excluded. This report does not authorize implementation.

## 2. Source Document Consistency

### Documents inspected

All seven source documents were read from the repository root:

1. [BUSINESS_SPECIFICATION.md](/home/rabbi/Desktop/marketplace/BUSINESS_SPECIFICATION.md)
2. [BUSINESS_WORKFLOWS.md](/home/rabbi/Desktop/marketplace/BUSINESS_WORKFLOWS.md)
3. [STATE_TRANSITIONS.md](/home/rabbi/Desktop/marketplace/STATE_TRANSITIONS.md)
4. [ROLE_PERMISSION_MATRIX.md](/home/rabbi/Desktop/marketplace/ROLE_PERMISSION_MATRIX.md)
5. [ARCHITECTURE_DESIGN.md](/home/rabbi/Desktop/marketplace/ARCHITECTURE_DESIGN.md)
6. [DATABASE_DESIGN.md](/home/rabbi/Desktop/marketplace/DATABASE_DESIGN.md)
7. [PHYSICAL_DATABASE_DESIGN.md](/home/rabbi/Desktop/marketplace/PHYSICAL_DATABASE_DESIGN.md)

The existing [FINAL_DESIGN_READINESS_REPORT.md](/home/rabbi/Desktop/marketplace/FINAL_DESIGN_READINESS_REPORT.md) was also read. `BUSINESS_SPECIFICATION.md` is treated as the primary business source of truth.

### Findings

- **CONFIRMED:** Pilot V1 is cash-only. Product Price and Customer Platform Charge are paid together at pickup; Delivery Charge is separately tracked and may be paid during transport or at pickup; Seller Platform Charge is separate and paid at Seller-to-Collection-Agent handover. An Agent records and verifies cash under the relevant workflow.
- **CONFIRMED:** Seller Group Confirmation is not payment-dependent. Active Seat Bookings may be confirmed without booking-time payment. Confirmation snapshots must not require or capture payment evidence as a qualification condition.
- **CONFIRMED:** A Seller handover shortage is recorded against the affected Customer Order with actual quantity and supporting evidence, escalated to Admin, and held until an Admin decision. Unaffected Orders in the Shipment continue. The Admin decision and actions are audited. No automatic cancellation, replacement, refund, penalty, or financial adjustment is defined.
- **CONFIRMED:** Shipment grouping is by Product Offer + Destination Agent; separate Customer Orders remain identifiable within a Shipment. Collection and Destination are functions of one Agent role.
- **PENDING DECISION:** The seven design documents deliberately leave important entity cardinalities, statuses, payment rules, lifecycle outcomes, security, and retention policies open. Those gaps must not be filled by ORM defaults.
- **SOURCE CONFLICT — refund policy:** `BUSINESS_SPECIFICATION.md` Sections 6.5, 7.2, 10.2, 10.5, and 11.1–11.2 retain different future refund-component statements. Workflows and state transitions correctly treat refund processing as future scope, but the conflicting policy language still needs owner review. No refund calculation or Pilot V1 refund workflow is proposed here.
- **SOURCE CONFLICT — approval status:** `ARCHITECTURE_DESIGN.md` says “Approved for Database Design,” while `BUSINESS_SPECIFICATION.md` Section 18 still marks Architecture Approval and Implementation Authorization `PENDING`. This plan does not reconcile the status or authorize implementation.
- **INTERNAL PHYSICAL-DESIGN INCONSISTENCY:** `PHYSICAL_DATABASE_DESIGN.md` Section 4.4 declares `digital_receipts.payment_transaction_id UUID NOT NULL`, while Sections 11, 14, and 15 say receipt-to-payment cardinality is pending and provisional. A mandatory scalar FK imposes a relationship choice; do not translate it into a Prisma relation until that decision is resolved.
- **STALE READINESS-REPORT FINDING:** The existing readiness report's FDR-02 says Cash-Booked Seat eligibility at confirmation is unresolved. This is superseded by the later, consistent rule in the current specification, workflow, and transition documents: payment does not gate Seller Group Confirmation. The current rule is the one to use.
- **CONCEPTUAL/PHYSICAL DIFFERENCE:** `DATABASE_DESIGN.md` intentionally leaves entity labels conceptual. `PHYSICAL_DATABASE_DESIGN.md` proposes a 39-table decomposition. A conceptual entity does not imply a one-table-per-entity requirement.

## 3. Proposed Table Inventory

The inventory below transcribes the **39 physical table candidates** in `PHYSICAL_DATABASE_DESIGN.md`. Every table is marked **PROPOSED** as a physical object. The underlying business concept can be confirmed while its persistence, table shape, and cardinality remain undecided.

Every proposed table has `id UUID PRIMARY KEY` and `created_at TIMESTAMPTZ NOT NULL`, except that `account_roles` may instead use `(account_id, role_code)` as its primary key. These are candidate conventions, not owner-approved storage requirements. All foreign keys should be reviewed for query indexes; PostgreSQL does not automatically create indexes on referencing columns.

`FK` below means proposed foreign key. “Indexes” describes the physical proposal and workload-oriented candidates, not a finalized migration list. Unless stated otherwise, no extra uniqueness or check constraint is approved.

### 3.1 Identity and Agent operations

#### `accounts` — PROPOSED

- **Purpose / workflows:** Account identity for Customer, Seller, Agent, and Admin authentication and access.
- **Fields:** `mobile_number TEXT NOT NULL`; `mobile_verified_at TIMESTAMPTZ NULL`; `account_status TEXT NULL`; common fields.
- **PK / relationships:** `id`; self-reference `assigned_by_account_id` is on `account_roles`, not here. Role/profile relationships originate from child tables.
- **Unique / checks:** Unique normalized mobile is only a pending candidate; no status vocabulary is approved.
- **Indexes:** Mobile lookup; add uniqueness only after mobile normalization, number-sharing, and account-recovery decisions.

#### `account_roles` — PROPOSED

- **Purpose / workflows:** Record role assignments for the four established roles; this does not itself grant permissions.
- **Fields:** `account_id UUID NOT NULL`; `role_code TEXT NOT NULL`; `assigned_at TIMESTAMPTZ NOT NULL`; `assigned_by_account_id UUID NULL`; common fields if using a surrogate key.
- **PK / FKs / relationships:** Candidate `id` PK or composite `(account_id, role_code)` PK; FKs to `accounts.id` for account and assigning account. Role-specific profiles reference `(account_id, role_code)`.
- **Unique / checks:** `UNIQUE(account_id, role_code)` if using `id`; role code limited to customer/seller/agent/admin. Permitted role combinations remain pending.
- **Indexes:** Unique role tuple also supports account-role lookup; index `assigned_by_account_id` if assignment history is queried.
- **Workflow:** Registration, Seller approval, Agent appointment, Admin access.

#### `customer_profiles` — PROPOSED

- **Purpose / workflows:** Customer participation and profile, without requiring Customer NID.
- **Fields:** `account_id UUID NOT NULL UNIQUE`; fixed `role_code`; common fields.
- **PK / FKs / relationships:** `id`; FK `account_id → accounts.id`; composite FK `(account_id, role_code) → account_roles(account_id, role_code)`.
- **Unique / checks:** Unique account; check role code is `customer`; no NID field is proposed.
- **Indexes:** Unique account index; composite role FK support.
- **Workflow:** Customer registration, booking, Orders, pickup, Disputes, Reviews.

#### `seller_profiles` — PROPOSED

- **Purpose / workflows:** Direct Seller/Supplier registration and approval.
- **Fields:** `account_id UUID NOT NULL UNIQUE`; fixed `role_code`; `nid TEXT NOT NULL`; `business_information JSONB NOT NULL`; `approval_status TEXT NULL`; `approved_at TIMESTAMPTZ NULL`; `approved_by_account_id UUID NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to account and composite matching role; `approved_by_account_id → accounts.id`.
- **Unique / checks:** Unique account; check role code is `seller`; approval-status values and any state checks remain pending. JSONB is a provisional business-information representation.
- **Indexes:** Unique account; approval queue index only after statuses and query shape are approved.
- **Workflow:** Seller registration/approval, Offer creation, Seller settlement.

#### `agent_profiles` — PROPOSED

- **Purpose / workflows:** One Agent identity that performs Collection and/or Destination functions.
- **Fields:** `account_id UUID NOT NULL UNIQUE`; fixed `role_code`; `agent_status TEXT NULL`; `appointed_at TIMESTAMPTZ NULL`; common fields.
- **PK / FKs / relationships:** `id`; account and composite matching-role FKs; parent of Collection Point, coverage, availability, and Agent-operation records.
- **Unique / checks:** Unique account; check role code is `agent`; appointment and status lifecycle pending.
- **Indexes:** Unique account; status index only after approved lifecycle and queue query.
- **Workflow:** Seller handover, Shipment transport, receiving, cash recording, pickup.

#### `agent_collection_points` — PROPOSED

- **Purpose / workflows:** Fixed Agent pickup/collection location used for seller handover and Customer pickup.
- **Fields:** `agent_id UUID NOT NULL UNIQUE`; `point_name TEXT NULL`; `address_text TEXT NOT NULL`; `division`, `district`, `upazila_thana`, `area_locality TEXT NULL`; `is_current BOOLEAN NOT NULL`; common fields.
- **PK / FKs / relationships:** `id`; `agent_id → agent_profiles.id`.
- **Unique / checks:** Unique Agent FK enforces at most one point per Agent and each point having one Agent; it does **not** ensure each Agent has a point. Preserve mandatory Agent/point setup by creating both atomically in one backend transaction. Point history/reassignment is pending.
- **Indexes:** Unique Agent FK; geography lookup indexes depend on the approved geographic model.
- **Workflow:** Agent onboarding, Destination Agent selection, Seller handover, Customer pickup.

#### `customer_locations` — PROPOSED

- **Purpose / workflows:** Customer location/address details for matching a suitable Destination Agent.
- **Fields:** `customer_account_id UUID NOT NULL`; `label TEXT NULL`; `division`, `district`, `upazila_thana`, `area_locality TEXT NULL`; `detailed_address TEXT NOT NULL`; `is_current BOOLEAN NOT NULL`; common fields.
- **PK / FKs / relationships:** `id`; `customer_account_id → customer_profiles.account_id`.
- **Unique / checks:** No uniqueness/check decision; Order-time address snapshot is pending.
- **Indexes:** Customer FK; geographic filters only when authoritative identifiers and query needs are approved.
- **Workflow:** Customer registration/profile updates, Agent selection, Order/pickup operations.

#### `agent_coverage_areas` — PROPOSED

- **Purpose / workflows:** Agent geographic coverage used to determine suitable Destination Agents.
- **Fields:** `agent_id UUID NOT NULL`; `area_level TEXT NOT NULL`; `area_identifier TEXT NULL`; `area_name TEXT NOT NULL`; `is_active BOOLEAN NOT NULL`; common fields.
- **PK / FKs / relationships:** `id`; `agent_id → agent_profiles.id`.
- **Unique / checks:** No geographic uniqueness or allowed level values are approved.
- **Indexes:** Agent FK and lookup on area identifier/level; exact index depends on geography decisions.
- **Workflow:** Agent coverage management and Customer Destination Agent selection.

#### `agent_availability` — PROPOSED

- **Purpose / workflows:** Record Agent availability, holidays, closures, and operational windows.
- **Fields:** `agent_id UUID NOT NULL`; `starts_at TIMESTAMPTZ NOT NULL`; `ends_at TIMESTAMPTZ NULL`; `availability_code TEXT NOT NULL`; `updated_by_account_id UUID NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Agent and updating account.
- **Unique / checks:** Availability vocabulary, recurrence, and time-range rules are pending; no range check should be assumed.
- **Indexes:** `(agent_id, starts_at, ends_at)` candidate and FK indexes.
- **Workflow:** Agent/Admin availability updates, booking/Agent selection.

### 3.2 Offers, booking, and Orders

#### `product_offers` — PROPOSED

- **Purpose / workflows:** Seller Offer and its product/Seat terms, available stock, closing/payment deadlines, handover time, and selected Collection Agent.
- **Fields:** `seller_id UUID NOT NULL`; `collection_agent_id UUID NOT NULL`; `product_type`, `product_name TEXT NOT NULL`; `product_description TEXT NULL`; `unit TEXT NOT NULL`; `quantity_per_seat NUMERIC(20,6) NOT NULL`; `price_per_seat NUMERIC(19,4) NOT NULL`; `currency_code CHAR(3) NOT NULL`; `minimum_seats`, `maximum_seats INTEGER NOT NULL`; `opening_stock_quantity`, `reserved_stock`, `available_stock NUMERIC(20,6) NOT NULL`; `offer_closes_at`, `payment_deadline_at`, `product_handover_at TIMESTAMPTZ NOT NULL`; `status_code TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Seller and selected Collection Agent. Parent of bookings, stock movements, confirmations, and Shipments.
- **Unique / checks:** Candidate checks: positive quantity per Seat; nonnegative stock/price; minimum Seats ≥ 1; maximum Seats ≥ minimum Seats. Exact stock/Maximum Seats validation, price rules, and status values remain pending. No required ordering between deadlines is established.
- **Indexes:** `(seller_id, created_at DESC)`; browse/status/closing index only after status and query design; optional Product Type index after taxonomy is approved.
- **Workflow:** Offer creation/publishing, Seat booking, Seller confirmation, handover, Shipment.

#### `media_assets` — PROPOSED

- **Purpose / workflows:** Metadata for product photos and operational evidence; binary files may live in external storage.
- **Fields:** `storage_provider TEXT NULL`; `object_key TEXT NOT NULL`; `mime_type TEXT NULL`; `byte_size BIGINT NULL`; `uploaded_by_account_id UUID NULL`; `retention_until TIMESTAMPTZ NULL`; common fields.
- **PK / FKs / relationships:** `id`; optional `uploaded_by_account_id → accounts.id`; linked to owners through `media_links`.
- **Unique / checks:** No `object_key` uniqueness, access, size, retention, or delete rule is approved.
- **Indexes:** Uploader FK; provider/object lookup only according to storage design.
- **Workflow:** Offer images, Seller/Agent handover photos, Shipment/receiving evidence, Dispute evidence.

#### `media_links` — PROPOSED

- **Purpose / workflows:** Associate a media asset with a Product Offer, handover, Shipment, issue, or Dispute.
- **Fields:** `media_asset_id UUID NOT NULL`; `owner_type TEXT NOT NULL`; `owner_id UUID NOT NULL`; `purpose TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FK to `media_assets.id`; `owner_type/owner_id` is polymorphic and has no ordinary FK to the owner.
- **Unique / checks:** No owner/purpose uniqueness decided.
- **Indexes:** `(owner_type, owner_id)` and media FK.
- **Workflow:** Product and evidence capture.
- **Technical risk:** Prisma cannot express a polymorphic relation as a normal typed relation; typed link tables are an alternative if strict FK integrity is required.

#### `seat_bookings` — PROPOSED

- **Purpose / workflows:** Customer reservation under an Offer, with one or more Seats and an initial Destination Agent selection.
- **Fields:** `product_offer_id UUID NOT NULL`; `customer_account_id UUID NOT NULL`; `destination_agent_id UUID NOT NULL`; `seat_count INTEGER NOT NULL`; `status_code TEXT NULL`; `booked_at TIMESTAMPTZ NOT NULL`; `idempotency_key TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Offer, Customer profile/account, Agent. Linked to stock movements, confirmation snapshots, Order allocations, and assignment history.
- **Unique / checks:** `seat_count >= 1`; idempotency uniqueness is a scoped retry-protection candidate, not a ban on legitimate repeat bookings. One row per Seat versus quantity-per-booking is pending.
- **Indexes:** `(product_offer_id, status_code)`; `(customer_account_id, booked_at DESC)`; FK indexes.
- **Workflow:** Individual Purchase/Group Buying booking, immediate stock reservation, cancellation/expiry, Destination Agent selection.

#### `stock_movements` — PROPOSED

- **Purpose / workflows:** Append-oriented ledger of stock reservation and release; Offer balances are proposed projections.
- **Fields:** `product_offer_id UUID NOT NULL`; `seat_booking_id UUID NULL`; `movement_type TEXT NOT NULL`; `seat_delta INTEGER NULL`; `available_delta`, `reserved_delta NUMERIC(20,6) NOT NULL`; `occurred_at TIMESTAMPTZ NOT NULL`; `recorded_by_account_id UUID NULL`; `idempotency_key TEXT NULL`; `reason TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Offer, optional booking, optional recording account.
- **Unique / checks:** Candidate nonzero movement and scoped idempotency checks; at-most-one opening movement per Offer is only a candidate partial uniqueness rule. Movement vocabulary and operation scope remain pending.
- **Indexes:** `(product_offer_id, occurred_at)`, `seat_booking_id`; scoped unique idempotency key if approved.
- **Workflow:** Initial Offer stock, reservation, release, inventory reconciliation.

#### `seller_group_confirmations` — PROPOSED

- **Purpose / workflows:** Record Seller's confirmation event that stops new Seat Booking and confirms included active bookings.
- **Fields:** `product_offer_id UUID NOT NULL`; `seller_id UUID NOT NULL`; `confirmed_at TIMESTAMPTZ NOT NULL`; `recorded_by_account_id UUID NOT NULL`; `note TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Offer, Seller, recording account; parent of confirmation snapshot rows.
- **Unique / checks:** No unique constraint on Offer is proposed; confirmation cardinality/history/retry semantics remain pending. Cross-check Seller owns Offer.
- **Indexes:** Offer and `confirmed_at`; confirmation history query only after cardinality decision.
- **Workflow:** Seller Group Confirmation, independent of payment status.

#### `seller_group_confirmation_seats` — PROPOSED

- **Purpose / workflows:** Write-once snapshot of which active Seat Booking/Seat was included at confirmation time.
- **Fields:** `seller_group_confirmation_id UUID NOT NULL`; `seat_booking_id UUID NOT NULL`; `seat_ordinal INTEGER NULL`; `captured_at TIMESTAMPTZ NOT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to confirmation and booking. A stable logical-Seat reference depends on the still-pending Seat granularity.
- **Unique / checks:** Candidate uniqueness per logical Seat within a confirmation; key depends on whether booking rows contain one Seat or multiple. `seat_ordinal > 0` and ordinal ≤ booking Seat count are candidates requiring cross-row validation. Snapshot is write-once.
- **Indexes:** `(seller_group_confirmation_id, seat_booking_id)`; optional ordinal in key/index only after Seat identity is approved.
- **Workflow:** Seller confirmation. **No payment-evidence FK or payment qualification is required.**

#### `customer_orders` — PROPOSED

- **Purpose / workflows:** Individually identifiable Customer purchase, fulfillment, pickup, dispute, and per-Order settlement eligibility.
- **Fields:** `customer_account_id UUID NOT NULL`; `destination_agent_id UUID NOT NULL`; `order_number TEXT NOT NULL`; `status_code TEXT NULL`; `pickup_deadline_at TIMESTAMPTZ NULL`; `completed_at TIMESTAMPTZ NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Customer profile/account and candidate authoritative Destination Agent. Linked to Seat allocations, Shipment allocations, payments/charges, receiving, pickup, issues, dispute, reviews, refunds, settlement.
- **Unique / checks:** Candidate unique `order_number`; no status or composition checks. Order creation timing/composition and Agent assignment authority are pending.
- **Indexes:** `(customer_account_id, created_at DESC)`, `(destination_agent_id, status_code)`, `pickup_deadline_at`; FK indexes.
- **Workflow:** Purchase through receiving, pickup, dispute, completion, settlement eligibility.

#### `order_seat_allocations` — PROPOSED

- **Purpose / workflows:** Preserve which bookings/Seat quantities compose each Customer Order.
- **Fields:** `customer_order_id UUID NOT NULL`; `seat_booking_id UUID NOT NULL`; `seat_count INTEGER NOT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Order and booking; feeds Shipment allocation.
- **Unique / checks:** `seat_count > 0`; split/combine rules and uniqueness are pending.
- **Indexes:** Both FKs; candidate lookup by Order and booking.
- **Workflow:** Booking-to-Order transformation, Order fulfillment/settlement.

#### `destination_agent_changes` — PROPOSED

- **Purpose / workflows:** Append history when a booking- or Order-level Destination Agent assignment changes.
- **Fields:** optional `customer_order_id`, optional `seat_booking_id`; required `previous_destination_agent_id`, `new_destination_agent_id`, `actor_account_id`; `changed_at TIMESTAMPTZ NOT NULL`; optional `admin_action_id`; `reason TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to exactly one candidate change target, old/new Agent, actor account, and optional Admin action.
- **Unique / checks:** Check exactly one of booking/Order target is non-null. No unique history rule. Assignment authority, Admin approval linkage, and snapshots are pending.
- **Indexes:** `(customer_order_id, changed_at)`, `(seat_booking_id, changed_at)` and FK indexes.
- **Workflow:** Customer's pre-confirmation Agent change and Admin-approved post-confirmation change.

### 3.3 Shipment and pickup

#### `shipments` — PROPOSED

- **Purpose / workflows:** Local transport grouping for one Product Offer + Destination Agent.
- **Fields:** `shipment_number TEXT NOT NULL`; `product_offer_id UUID NOT NULL`; `destination_agent_id UUID NOT NULL`; `created_by_agent_id UUID NOT NULL`; `total_quantity NUMERIC(20,6) NOT NULL`; `status_code TEXT NULL`; `transport_handover_at TIMESTAMPTZ NOT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Offer, destination Agent, creating Agent. Parent of Order allocations, receiving, cost records, and issue reports.
- **Unique / checks:** Candidate `UNIQUE(product_offer_id, destination_agent_id)` expresses confirmed grouping; `shipment_number` unique candidate; `total_quantity >= 0`. Lost/partial/reshipment handling may require an approved exception model.
- **Indexes:** Unique Offer+destination pair; `(destination_agent_id, status_code)` after statuses are approved; FK indexes.
- **Workflow:** Collection Agent dispatch, transport, Destination Agent receiving.

#### `shipment_order_allocations` — PROPOSED

- **Purpose / workflows:** Preserve each Customer Order and its product/Seat allocation inside a shared Shipment.
- **Fields:** `shipment_id UUID NOT NULL`; `customer_order_id UUID NOT NULL`; `order_seat_allocation_id UUID NULL`; `seat_count INTEGER NULL`; `quantity NUMERIC(20,6) NOT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Shipment, Order, optional Order-Seat allocation.
- **Unique / checks:** `quantity >= 0` candidate; no unique or split rule approved. Cross-check Order Offer and Destination Agent against Shipment transactionally or through an approved composite-key design.
- **Indexes:** Shipment and Order FKs; optional allocation FK.
- **Workflow:** Shipment grouping, per-Customer visibility, Shipment/Order receiving.

#### `seller_handover_records` — PROPOSED

- **Purpose / workflows:** Seller-to-Collection-Agent handover, actual total quantity, condition, evidence context, and completion.
- **Fields:** `product_offer_id`, `seller_id`, `collection_agent_id UUID NOT NULL`; `quantity_received NUMERIC(20,6) NOT NULL`; visible/packaging condition; `received_at TIMESTAMPTZ NOT NULL`; `issue_reported BOOLEAN NOT NULL`; `handover_completed_at TIMESTAMPTZ NULL`; `idempotency_key TEXT NULL`; `notes TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Offer, Seller, Collection Agent; optional issues/media/charge links.
- **Unique / checks:** `quantity_received >= 0`; candidate scoped completion idempotency; no one-handover-per-Offer constraint. Validate Seller and Agent match Offer. Completion is gated on applicable Seller Platform Charge verification under the approved mapping.
- **Indexes:** Offer, Seller, Collection Agent, received time; idempotency scope if approved.
- **Workflow:** Seller handover and shortage/damage reporting.

#### `shipment_receiving_records` — PROPOSED

- **Purpose / workflows:** Shipment-level Destination Agent receipt/inspection record.
- **Fields:** `shipment_id`, `destination_agent_id UUID NOT NULL`; `quantity_received NUMERIC(20,6) NOT NULL`; visible/packaging condition; `received_at TIMESTAMPTZ NOT NULL`; `issue_reported BOOLEAN NOT NULL`; `notes TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Shipment and receiving Agent; parent context for Order-level receiving events.
- **Unique / checks:** `quantity_received >= 0`; multiplicity, correction, and partial receipt rules pending.
- **Indexes:** Shipment and Agent FKs; Shipment/time for operations.
- **Workflow:** Destination Agent Shipment receiving.

#### `order_receiving_records` — PROPOSED

- **Purpose / workflows:** Record separate receipt confirmation for each Customer Order allocation within a Shipment.
- **Fields:** `shipment_order_allocation_id`, `shipment_receiving_record_id`, `destination_agent_id UUID NOT NULL`; `quantity_received NUMERIC(20,6) NOT NULL`; visible/packaging condition; `issue_reported BOOLEAN NOT NULL`; `received_at`, `recorded_at TIMESTAMPTZ NOT NULL`; `idempotency_key TEXT NULL`; `notes TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to allocation, Shipment-level receiving record, receiving Agent. Order and Shipment are resolved through allocation/parent record.
- **Unique / checks:** Nonnegative quantity; candidate scoped idempotency only. Do not impose one event per Order/allocation.
- **Indexes:** `(shipment_order_allocation_id, recorded_at)`, `shipment_receiving_record_id`, Agent FK.
- **Workflow:** Per-Order receiving, partial/issue recording, readiness for pickup.

#### `transport_cost_records` — PROPOSED

- **Purpose / workflows:** Record actual local transport cost for comparison with collected Delivery Charges.
- **Fields:** `shipment_id UUID NOT NULL`; `amount NUMERIC(19,4) NOT NULL`; `currency_code CHAR(3) NOT NULL`; `recorded_by_agent_id UUID NOT NULL`; `incurred_at TIMESTAMPTZ NULL`; `recorded_at TIMESTAMPTZ NOT NULL`; `evidence_reference TEXT NULL`; `notes TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Shipment and recording Agent.
- **Unique / checks:** Candidate nonnegative amount; cost-record cardinality and reconciliation remain pending.
- **Indexes:** `(shipment_id, recorded_at)` and Agent FK.
- **Workflow:** Agent transport, actual cost versus Delivery Charge, Admin reconciliation.

#### `pickup_verifications` — PROPOSED

- **Purpose / workflows:** Issue/verify/consume an Order pickup OTP challenge.
- **Fields:** `customer_order_id`, `destination_agent_id`, `customer_account_id UUID NOT NULL`; `verification_reference TEXT NULL`; `verification_secret_hash BYTEA NULL`; `issued_at`, `expires_at TIMESTAMPTZ NOT NULL`; `verified_at`, `consumed_at TIMESTAMPTZ NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Order, Destination Agent, Customer.
- **Unique / checks:** No one-challenge-per-Order or expiry/attempt rule approved; cross-check Agent and Customer match Order.
- **Indexes:** Order and issue time; challenge reference lookup if selected.
- **Workflow:** Customer pickup, OTP verification and completion. Never store plaintext OTP.

#### `pickup_otp_attempts` — PROPOSED

- **Purpose / workflows:** Record attempts against a pickup verification without storing submitted OTP.
- **Fields:** `pickup_verification_id UUID NOT NULL`; `attempted_at TIMESTAMPTZ NOT NULL`; `outcome_code TEXT NOT NULL`; `recorded_by_agent_id UUID NULL`; `verification_reference TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to verification and optional Agent.
- **Unique / checks:** Outcome vocabulary, attempt limit, retry policy and retention pending; no plaintext code field.
- **Indexes:** `(pickup_verification_id, attempted_at)` and Agent FK.
- **Workflow:** Pickup verification/security audit.

### 3.4 Finance

#### `charge_configurations` — PROPOSED

- **Purpose / workflows:** Candidate Admin-managed fixed platform charges, Delivery Charge rules and maximum limits.
- **Fields:** `configuration_type TEXT NOT NULL`; `fixed_amount`, `maximum_amount NUMERIC(19,4) NULL`; `currency_code CHAR(3) NULL`; `parameters JSONB NULL`; `effective_from`, `effective_to TIMESTAMPTZ NULL`; `created_by_account_id UUID NOT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FK to creating account; referenced by charges.
- **Unique / checks:** No config-type/effective-date uniqueness approved; `effective_to > effective_from` only if effective dating is approved. Formula and versioning remain pending.
- **Indexes:** Configuration type and effective-date lookup if version history is approved.
- **Workflow:** Admin platform-charge and Delivery Charge configuration.

#### `charges` — PROPOSED

- **Purpose / workflows:** Represent distinct Product Price, Customer Platform Charge, Customer Delivery Charge, and Seller Platform Charge obligations.
- **Fields:** `charge_type TEXT NOT NULL`; `payer_account_id UUID NOT NULL`; nullable `product_offer_id`, `seat_booking_id`, `customer_order_id`, `seller_handover_record_id`, `charge_configuration_id UUID`; `amount NUMERIC(19,4) NOT NULL`; `currency_code CHAR(3) NOT NULL`; `status_code TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to payer, Offer, booking, Order, Seller handover, configuration. A payment allocation connects the charge to payments.
- **Unique / checks:** Candidate nonnegative amount. No exclusive-subject check or charge cardinality should be imposed while subject/granularity is pending. Seller Platform Charge remains distinct from Customer-side charges.
- **Indexes:** `(payer_account_id, created_at DESC)`, configuration FK and all used subject FKs; charge status index only after states/query needs are known.
- **Workflow:** Cash at pickup, Delivery Charge collection, Seller charge at handover, future refund and settlement linkage.

#### `payment_transactions` — PROPOSED

- **Purpose / workflows:** Record Agent-recorded Pilot V1 cash payment events and verification.
- **Fields:** `payer_account_id UUID NOT NULL`; `payment_method TEXT NOT NULL`; `channel TEXT NOT NULL`; `amount NUMERIC(19,4) NOT NULL`; `currency_code CHAR(3) NOT NULL`; `status_code TEXT NULL`; `idempotency_key TEXT NULL`; `recorded_by_agent_id UUID NOT NULL`; `verified_at TIMESTAMPTZ NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to payer account and recording Agent; many-to-many candidate relationship to charges through allocations.
- **Unique / checks:** Candidate nonnegative amount; scoped idempotency key only after scope is approved. Cash status/verification vocabulary and transaction grouping are pending. No Online Payment provider fields are in Pilot V1.
- **Indexes:** `(payer_account_id, created_at DESC)`, Agent FK, status/time only after approved status/query model.
- **Workflow:** Customer cash payment, Seller cash charge, Agent verification and audit.

#### `payment_allocations` — PROPOSED

- **Purpose / workflows:** Map a cash payment transaction to one or more charge records.
- **Fields:** `payment_transaction_id UUID NOT NULL`; `charge_id UUID NOT NULL`; `allocated_amount NUMERIC(19,4) NOT NULL`; `currency_code CHAR(3) NOT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to payment transaction and charge; explicit join model rather than implicit many-to-many.
- **Unique / checks:** Candidate nonnegative allocated amount. No uniqueness that permits only one payment per charge; whether a payment can cover multiple charges or a charge can have multiple payments remains pending.
- **Indexes:** `payment_transaction_id`, `charge_id`; composite uniqueness not selected.
- **Workflow:** Match Customer/Seller cash receipts to applicable charges and verify before the relevant handover.

#### `digital_receipts` — PROPOSED

- **Purpose / workflows:** Persist or represent Digital Receipt issued for a recorded cash payment.
- **Fields:** `payment_transaction_id UUID NOT NULL` in the current candidate; `receipt_number TEXT NOT NULL`; `amount NUMERIC(19,4) NOT NULL`; `payment_method TEXT NOT NULL`; `issued_at TIMESTAMPTZ NOT NULL`; `idempotency_key TEXT NULL`; nullable `product_offer_id`, `customer_order_id`, `seller_handover_record_id UUID`; `receipt_payload JSONB NULL`; common fields.
- **PK / FKs / relationships:** `id`; candidate FKs to Payment Transaction, Offer, Order, Seller handover.
- **Unique / checks:** Candidate unique receipt number and scoped issuance idempotency key. **The non-null scalar payment FK conflicts with pending receipt-to-payment cardinality; leave the relationship provisional and do not implement this constraint until approved.** No one-receipt-per-payment rule is stated.
- **Indexes:** Payment and context FKs; receipt-number unique lookup; issuance idempotency index if approved.
- **Workflow:** Customer pickup receipt and Seller handover receipt.

#### `refunds` — PROPOSED, FUTURE FEATURE

- **Purpose / workflows:** Future record of an approved Refund, not a Pilot V1 payment workflow.
- **Fields:** nullable `customer_order_id`, `charge_id`, `original_payment_transaction_id UUID`; `amount NUMERIC(19,4) NOT NULL`; `currency_code CHAR(3) NOT NULL`; `status_code TEXT NULL`; `decided_by_account_id UUID NULL`; `processed_at TIMESTAMPTZ NULL`; `provider_reference TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Order, charge, original payment, deciding account.
- **Unique / checks:** Candidate nonnegative amount; no eligibility, uniqueness, status, or payment cardinality approved. Provider reference is future-only and not an Online Payment integration.
- **Indexes:** Order/payment/charge FKs; status/time only after future lifecycle approval.
- **Workflow:** No Pilot V1 refund processing; retained for future design only.

#### `seller_settlements` — PROPOSED

- **Purpose / workflows:** Candidate per-Customer-Order Seller settlement eligibility and payout record.
- **Fields:** `seller_id UUID NOT NULL`; `customer_order_id UUID NOT NULL`; `amount NUMERIC(19,4) NULL`; `currency_code CHAR(3) NULL`; `payout_method`, `status_code`, `provider_reference TEXT NULL`; `eligible_at TIMESTAMPTZ NOT NULL`; `paid_at TIMESTAMPTZ NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Seller and Customer Order.
- **Unique / checks:** No unique Order constraint while payout attempts/adjustments are pending; amount/payout lifecycle remain undecided.
- **Indexes:** Seller and Order FKs; `(status_code, created_at)` only when statuses and reconciliation queries are approved.
- **Workflow:** Eligibility follows each completed Customer Order; calculation, deductions, payout schedule, and reconciliation remain pending.

### 3.5 Disputes, reviews, and operations

#### `operational_issue_reports` — PROPOSED

- **Purpose / workflows:** Agent-reported shortage, damage, delay, or other operational issue with Admin review.
- **Fields:** `reported_by_agent_id UUID NOT NULL`; nullable `product_offer_id`, `shipment_id`, `customer_order_id`, `seller_handover_record_id UUID`; `actual_quantity_received NUMERIC(20,6) NULL`; `issue_description TEXT NOT NULL`; `status_code TEXT NULL`; `reported_at TIMESTAMPTZ NOT NULL`; `reviewed_by_account_id UUID NULL`; `decision_note TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Agent, Offer, Shipment, Order, handover, reviewer account; supporting photos through `media_links`.
- **Unique / checks:** For a Seller handover shortage, business workflow requires the affected Order, handover, actual quantity, and evidence. Other issue types keep these optional. No expected-quantity, outcome, or report-count constraint is approved.
- **Indexes:** `(customer_order_id, created_at DESC)`, `(status_code, created_at)` for Admin queue after status approval; relevant FKs.
- **Workflow:** Seller shortage hold/escalation, Agent issue and evidence capture.

#### `disputes` — PROPOSED

- **Purpose / workflows:** Customer complaint before OTP handover; affected Order remains incomplete/held for Admin review.
- **Fields:** `customer_order_id UUID NOT NULL`; `customer_account_id UUID NOT NULL`; `description TEXT NOT NULL`; `status_code TEXT NULL`; `decided_by_account_id UUID NULL`; `decision_note TEXT NULL`; `decided_at TIMESTAMPTZ NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Order, Customer profile, deciding account; media via `media_links`.
- **Unique / checks:** Dispute multiplicity, status, category, evidence and remedy rules pending; transactionally validate Customer owns Order.
- **Indexes:** `(customer_order_id, created_at DESC)`, `(status_code, created_at)` for Admin review; account FKs.
- **Workflow:** Customer Dispute, Admin review, possible future remedy.

#### `seller_reviews` — PROPOSED

- **Purpose / workflows:** Customer 1–5 star Seller review after receiving product.
- **Fields:** `customer_account_id`, `seller_id UUID NOT NULL`; nullable `customer_order_id`, `product_offer_id UUID`; `rating SMALLINT NOT NULL`; `review_text TEXT NULL`; `moderation_status TEXT NULL`; common fields.
- **PK / FKs / relationships:** `id`; FKs to Customer, Seller, optional Order and Offer.
- **Unique / checks:** `rating BETWEEN 1 AND 5` reflects the confirmed scale. Review subject, eligibility, moderation, and repeat-review uniqueness remain pending.
- **Indexes:** `(seller_id, created_at DESC)`, other FKs.
- **Workflow:** Post-receipt Customer review; no Agent rating/review.

#### `admin_actions` — PROPOSED

- **Purpose / workflows:** Record Admin operational decisions, including Seller approval, holds/cancellations, shortage decisions, disputes, penalties, and configuration actions.
- **Fields:** `admin_account_id UUID NOT NULL`; `action_type TEXT NOT NULL`; `target_type`, `target_id UUID NOT NULL`; `decision`, `reason TEXT NULL`; `occurred_at TIMESTAMPTZ NOT NULL`; `correlation_id UUID NULL`; common fields.
- **PK / FKs / relationships:** `id`; FK to Admin account. Generic target is polymorphic and has no target FK.
- **Unique / checks:** Action and decision vocabularies pending; no target-type check selected.
- **Indexes:** `(target_type, target_id, occurred_at DESC)`, `(admin_account_id, occurred_at DESC)`, correlation ID.
- **Workflow:** Admin approval and operational decision/audit trail.

#### `audit_events` — PROPOSED

- **Purpose / workflows:** Append-oriented supplemental record of important financial/operational actions and events.
- **Fields:** `actor_account_id UUID NULL`; `actor_kind TEXT NOT NULL`; `event_type TEXT NOT NULL`; `target_type`, `target_id UUID NOT NULL`; `occurred_at TIMESTAMPTZ NOT NULL`; `correlation_id UUID NULL`; `details JSONB NULL`; common fields.
- **PK / FKs / relationships:** `id`; optional FK to account. Generic target is polymorphic and has no target FK.
- **Unique / checks:** Append-only policy and event vocabulary are not enforced by the candidate table; broader audit scope/retention/correction decisions are pending. Exclude OTPs, credentials, and unnecessary personal data.
- **Indexes:** `(target_type, target_id, occurred_at DESC)`, `(actor_account_id, occurred_at DESC)`, correlation ID.
- **Workflow:** Confirmed requirement to record Admin decisions and operational actions for Seller inability-to-fulfill and Seller handover shortages; additional mandatory event coverage remains pending.

## 4. Entity Relationship Overview

| Relationship | Status | Database planning implication |
|---|---|---|
| Account → role assignment; role-specific Customer/Seller/Agent profile | **PROPOSED / PENDING DECISION** | Role concepts are confirmed; whether accounts may hold multiple roles and which combinations are allowed are not. Profile-to-role composite FK is a technical candidate. |
| Seller → Offers; Offer → selected Collection Agent | **CONFIRMED business relationship; PROPOSED FK** | Seller must be approved before publishing. Cross-check that Offer Seller is approved and selected Agent is valid in the creating operation. |
| Agent → fixed Collection Point | **CONFIRMED concept; PROPOSED 1:1 representation** | Unique non-null FK enforces at-most-one point per Agent only. Atomic creation of Agent plus required point is needed to preserve mandatory participation. |
| Customer + Offer → Seat Booking | **CONFIRMED business behavior; PROPOSED row shape** | Multiple Seats per Customer are supported; whether a booking row is one Seat or a quantity remains pending. Booking immediately reserves stock. |
| Offer → stock ledger and projections | **CONFIRMED reservation/release; PROPOSED ledger** | `stock_movements` as source of truth and Offer balance columns as projections are technical recommendations. Movement types beyond known reserve/release and post-fulfillment semantics remain pending. |
| Offer → Seller Group Confirmation → included active Seat snapshot | **CONFIRMED confirmation independent of payment; PROPOSED snapshot** | Snapshot records membership only. No payment evidence or Customer payment predicate may qualify the Seat. Confirmation cardinality and stable Seat identity remain pending. |
| Booking ↔ Customer Order through Order-Seat allocation | **PROPOSED / PENDING DECISION** | Order creation trigger, composition, and split/combine rules are unresolved. |
| Booking/Order → Destination Agent, changes → history | **CONFIRMED selection/change timing; PENDING authority level** | Exactly one current value must be authoritative; the other, if kept, must be a defined snapshot/derived value. Post-confirmation change requires Admin approval. |
| Product Offer + Destination Agent → Shipment | **CONFIRMED grouping; PROPOSED unique key** | One Shipment per pair is the confirmed grouping. Lost, partial, and reshipment exception handling remains pending and can affect the final key. |
| Shipment ↔ Customer Orders via allocations | **CONFIRMED per-Order identity; PROPOSED join table** | Each Order and its allocation remain identifiable; one Order spanning multiple Shipments remains pending. |
| Shipment-level receipt → per-Order receiving event | **CONFIRMED per-Order receiving; PROPOSED two-record model** | The linkage must validate same Shipment and Agent within a transaction. Event multiplicity, correction, and partial receipt remain pending. |
| Seller handover → Seller Platform Charge → cash payment/verification → handover completion | **CONFIRMED gate; PROPOSED FK/allocation** | Keep Seller charge separate from Customer charges and confirmation eligibility. A nullable FK is not proof of charge cardinality; backend validates approved charge context. |
| Customer charges ↔ cash payments via allocations | **CONFIRMED separate charge meanings; PENDING cardinality** | Candidate many-to-many mapping does not approve split/aggregate payments or multiple charges per payment. Customer-side payments do not gate Seller Group Confirmation. |
| Payment Transaction ↔ Digital Receipt | **PENDING DECISION** | Current `NOT NULL` scalar FK is only provisional. A multi-transaction receipt may require an explicit join/mapping table. Do not decide or add uniqueness now. |
| Order → pickup OTP challenge/attempts | **CONFIRMED Order ID + OTP; PROPOSED records** | No plaintext OTP. Expiry, attempts, resend/supersession, and valid challenge multiplicity remain pending. |
| Shipment → actual transport cost and Customer Delivery Charge | **CONFIRMED distinct financial facts; PROPOSED cost table** | Actual cost allocation uses Product Type + Quantity basis; exact formula pending. Customer estimate/maximum is a separate calculation and must not be conflated. |
| Order → dispute, issue, refund, settlement, review | **Mixed** | Dispute before OTP and per-Order settlement eligibility are confirmed; refund is future; multiplicity, amounts, lifecycle, review subject and links remain pending. |
| Admin → actions/audit | **Confirmed audit for Seller failure/shortage; PROPOSED mechanism** | Polymorphic targets lack FK guarantees. Broader audit policy, permissions, correction and retention remain pending. |

## 5. Constraints and Index Strategy

### 5.1 Candidate primary/foreign keys

- Candidate `UUID id` primary keys are proposed for all entities; `account_roles` may instead have composite `(account_id, role_code)`.
- Candidate FKs connect profiles to `accounts` and role assignments; Offers to Sellers/Collection Agents; bookings to Offers/Customers/Agents; Orders to Customers/Agents; allocation tables to their participating records; and finance/operations records to their applicable participants and business records.
- Prefer restrictive/no-cascade deletion for financial, fulfillment, review, and audit history. Account archival/deletion and retention are pending.
- `media_links`, `admin_actions`, and `audit_events` use polymorphic targets (`owner_type/owner_id` or `target_type/target_id`), which cannot be ordinary typed foreign keys.
- FKs only prove referenced rows exist. They do not prove, for example, that a handover Seller and Agent match an Offer, a Shipment allocation Order matches the Shipment Offer/Agent, a payment payer matches its charge, or an issue's handover and affected Order belong together. Validate those invariants in backend transactions or an approved composite-key design.

### 5.2 Unique and check constraints

**Candidate uniqueness**

- `account_roles(account_id, role_code)`; unique account on each role profile.
- `agent_collection_points(agent_id)`; does not enforce reverse mandatory participation.
- `shipments(product_offer_id, destination_agent_id)` to represent confirmed grouping, subject to future exception decisions.
- Candidate unique public identifiers: Order number, Shipment number, receipt number.
- Scoped idempotency keys for booking, stock movements, payment recording, handover completion, receiving, and receipt issuance; exact scope and retention are pending. These must protect retries, not suppress distinct valid actions.
- Candidate confirmation-snapshot logical Seat uniqueness depends on approved Seat granularity.
- No unique Offer-to-confirmation, payment-per-charge, receipt-to-payment, settlement-per-Order, booking-per-Customer/Offer, or review-per-Order constraints are approved.
- A unique normalized mobile number is pending.

**Candidate checks**

- Positive `quantity_per_seat`; nonnegative stock/amounts/allocations/received quantities; `minimum_seats >= 1`; `maximum_seats >= minimum_seats`; booking Seat count ≥ 1; review rating 1–5.
- `destination_agent_changes` must target exactly one of booking or Order.
- Optional effective configuration range check only if versioning is approved.
- Do not constrain deadline ordering, available stock versus Maximum Seats arithmetic, sums of payment allocations, payment completion, status transitions, or cross-table Offer/Order/Shipment consistency until the underlying rules are decided.

### 5.3 Index candidates

- Index FK columns used in lookups/joins; the physical proposal specifically calls out profile/account, Offer/Seller/Agent, booking/Customer/Offer, Order/Customer/Agent, Shipment/Offer/Agent, allocation, finance, dispute, and review FKs.
- Browse/offers: Seller + creation time, optionally status + closing time and Product Type after query/status taxonomy approval.
- Booking/stock: Offer + status, Customer + booking time, stock movement Offer + event time, booking ID, and approved idempotency scope.
- Orders/assignment: Customer + creation time, Destination Agent + status, pickup deadline, change-history target + time.
- Shipments: unique Offer + Destination Agent; Destination Agent + status after lifecycle/status approval.
- Receiving: Shipment allocation + recorded time, Shipment receiving context, OTP verification + attempt time.
- Finance: payer + creation time; payment allocation by payment and charge; configuration/effective-date lookup only if versioned.
- Admin/issues/audit: affected Order + creation time; status + creation time after status approval; target + event time; actor + event time; correlation ID.
- Validate all candidates against actual API query plans. Do not add speculative full-text, trigram, geospatial, or extension-backed indexes.

## 6. Transaction and Data Integrity Strategy

These are **technical recommendations** from the physical proposal, not new business rules.

### Stock ledger, projections, and concurrency

- Treat `stock_movements` as the proposed authoritative ledger; `product_offers.available_stock` and `reserved_stock` are cached projections to be reconciled.
- Record initial Offer stock and opening movement atomically and idempotently; avoid duplicate opening stock on a retried Offer create.
- Reserve stock and insert a booking in one transaction. Serialize concurrent bookings for the Offer, re-read stock and applicable Seat count, verify approved capacity rules, record the movement, update projections, and commit all together.
- Release reserved stock only with the approved cancellation/expiry outcome; record release movement and booking state atomically.
- Seller Group Confirmation must atomically snapshot the active bookings and stop concurrent booking/cancellation changes. **Payment status is not a predicate.**
- Ledger movement vocabulary, active Seat counting, post-fulfillment balance semantics, and reconciliation ownership remain pending.

### Financial, fulfillment, and retry integrity

- Persist cash transaction, approved charge allocation, Agent, verification outcome, and related audit event atomically under the approved payment mapping. The precise verification vocabulary, correction process, cash custody, reconciliation, and idempotency scope are pending.
- Validate Seller Platform Charge evidence against its applicable charge context before Seller handover completes; do not use that Seller charge as Customer payment or Seller Group Confirmation evidence.
- Issue/persist receipts atomically with the related payment and audit record if receipt persistence is approved; the relationship/cardinality itself remains pending.
- Build Shipments and their Order allocations atomically; confirm all allocations share the Shipment's Offer and Destination Agent according to the final authoritative assignment model.
- Keep Shipment-level receiving and per-Order receiving separately traceable; transactionally validate both refer to the same Shipment/Agent.
- Hold a shortage-affected Order pending Admin decision and audit the decision/actions; do not automatically alter unaffected Orders or invent cancellation, replacement, refund, penalty, or adjustment.
- At pickup, enforce required applicable payments before product handover and consume the OTP atomically to prevent replay. The exact inspection/payment/OTP/completion sequence and challenge policy remain pending.
- Use idempotency only for the same retried operation once scope and retention are approved. Do not use it as an unapproved business uniqueness rule.

### Money, time, retention, and audit

- `NUMERIC(19,4)` for money and `NUMERIC(20,6)` for quantities are physical proposals, not approved scale/rounding rules. No floating-point money.
- Do not assume BDT-only persistence, tax/withholding treatment, amount rounding, or currency conversion policy.
- `TIMESTAMPTZ` preserves an instant; display timezone and local scheduling policy remain pending.
- Retain historical financial and operational facts; prefer restrictive FKs/deactivation over destructive cascades. Exact retention/privacy/erasure rules remain pending.
- Append-oriented `audit_events` and separate `admin_actions` are technical candidates. The required Admin decision/action audit for Seller failure and handover shortage is confirmed; broader event coverage, access, corrections, and retention are not.

## 7. Pending Business Decisions

“Can proceed?” below is scoped to the affected schema/workflow, not to this planning report. A safe deferral means excluding that table/feature or leaving the relevant relation unimplemented; it does not mean selecting a default.

| Decision still open | Affected tables/relationships | Can implementation proceed without it? |
|---|---|---|
| Whether an account may have multiple roles and allowed combinations; identity sharing, normalized/unique mobile and recovery | `accounts`, `account_roles`, all profiles | **Not for final identity constraints.** A provisional identity foundation could be built only after explicitly deferring role combinations and uniqueness. |
| Seller, Agent, and Admin onboarding/verification states; Seller rejection, resubmission, suspension; exact business-information fields | `seller_profiles`, `agent_profiles`, `account_roles`, `admin_actions` | **Not for complete registration/approval workflows.** Confirmed Seller-approved-before-publishing guard remains; unresolved states cannot be invented. |
| Whether every Agent's fixed Collection Point is mandatory at Agent creation; point reassignment/history and geographic authority | `agent_profiles`, `agent_collection_points`, coverage/location tables | **Limited.** Can preserve the fixed-point concept, but creation paths must be atomic if participation is mandatory; history/geographic constraints must wait. |
| Product Type taxonomy/catalog, product units and quantity precision; final categories and product quality standards | `product_offers`, `charge_configurations`, indexes | **Limited.** Offer fields can be planned, but catalog/taxonomy/precision-dependent constraints and filters cannot be finalized. |
| Offer editing after booking; price/stock/quantity/Agent/deadline changes and required historical snapshots | `product_offers`, `seat_bookings`, `customer_orders`, configuration references | **Not for safe historical terms.** Offer versioning/snapshot choice must be decided before permitting edits with existing bookings. |
| Seat representation: one row per Seat or booking row with count; stable Seat identity and confirmation snapshot key | `seat_bookings`, `stock_movements`, `seller_group_confirmation_seats`, allocation tables | **Not for final keys/unique constraints.** The confirmed business behavior—multiple Seats and payment-independent confirmation—can be represented in planning, not by choosing the key shape. |
| Payment Deadline purpose/effect, despite pickup-payment model | `product_offers`, booking/Seat lifecycle | **Limited.** It may be retained as a field, but no cancellation, payment gate, or state transition may be inferred from it. |
| Exact Customer Order creation trigger, Order composition, booking/Seat split/combine, Order across Offers/Shipments | `customer_orders`, `order_seat_allocations`, `shipment_order_allocations`, charges, reviews, settlement | **No for final Order/finance/fulfillment relations.** |
| Authoritative Destination Agent level—booking or Order—snapshot semantics, assignment history, post-confirmation approval, and Shipment regrouping | `seat_bookings`, `customer_orders`, `destination_agent_changes`, `shipments` | **No for final assignment constraints.** Keep one authority only; do not synchronize two independent fields by assumption. |
| Full statuses/transitions for Offer, Seat, Order, Shipment, handover, receiving, issues, payment, disputes, settlement | Most lifecycle tables | **No for lifecycle enforcement.** `TEXT` rather than invented enums can defer vocabulary, but it does not supply missing business outcomes. |
| Seller Group Confirmation cardinality, retry/history, and precise included-Seat identity | `seller_group_confirmations`, snapshot, stock, Orders | **Limited.** Payment-independent snapshot requirement is settled; Offer confirmation cardinality and stable key remain open. |
| Customer/Seller charge subject and granularity; transaction-to-charge cardinality; partial/multiple payment and allocation behavior | `charges`, `payment_transactions`, `payment_allocations`, `seller_handover_records`, receipts | **No for final financial schema.** Do not assume one payment per charge, one charge per Seat, or customer-side transaction grouping beyond the confirmed together/separate distinctions. |
| Receipt persistence, Customer receipt contents, receipt-to-payment cardinality and correction/idempotency | `digital_receipts`, `payment_transactions`, possible mapping table | **No for receipt FK/cardinality.** Keep scalar payment FK provisional; multi-payment receipts may need a junction/mapping. |
| Agent cash custody/remittance/reconciliation, verification steps, corrections, and delivery-charge collecting Agent function | Payment, allocation, receipt, audit, cost records | **No for operational finance controls.** Required Agent recording/verification can be specified; custody and reconciliation cannot be invented. |
| Customer Delivery Charge estimation formula/configuration/maximum versioning; separate actual transport cost allocation formula and comparison aggregation | `charge_configurations`, `charges`, `transport_cost_records`, Shipment allocations | **No for calculation constraints.** Confirmed: estimate depends on Product Type and Quantity and has an Admin maximum; actual-cost allocation basis is Product Type + Quantity. The formulas and their linkage remain pending and distinct. |
| Actual transport cost record multiplicity, evidence, custody and reconciliation | `transport_cost_records`, Charges/Shipment mapping, audit | **Limited.** Recording actual cost can be planned; allocation/reconciliation cannot. |
| Refund eligibility, amount/components, payment linkage, timing, method, retry, correction, and status | `refunds`, `charges`, payments, Orders | **Yes only by excluding Refund processing from Pilot V1.** Refund is future scope; do not create an operational flow or infer policy. |
| Seller settlement formula, deductions, schedule, payout release/provider details, reconciliation, retries/adjustments | `seller_settlements`, payments, Orders | **Limited.** Per-completed-Order eligibility is confirmed; payout calculation and lifecycle may be deferred, but cannot be implemented as assumed. |
| Lost Shipment, Partial Fulfillment, Reshipment and one-pair Shipment uniqueness interaction | `shipments`, allocations, receiving, issues | **No for exception-capable final Shipment constraints.** Preserve confirmed grouping while resolving how exceptions fit; do not weaken uniqueness silently. |
| Seller shortage expected-quantity source, Order-to-handover mapping, issue multiplicity, Admin hold release and lifecycle | Handover, issue reports, Orders, media, Admin/audit | **Limited.** Record actual quantity/evidence, escalate, hold, protect unaffected Orders and audit Admin decision as confirmed. No automatic financial/fulfillment outcome. |
| Damage/loss responsibility, dispute categories/evidence/SLA/remedies, replacement, cancellation by stage | `operational_issue_reports`, `disputes`, Orders, refunds, Admin actions | **No for automatic outcomes.** Admin review path can be planned; status/resolution matrix remains pending. |
| OTP expiry, attempt limit, resend/invalidation, number of simultaneously valid challenges, provider/hash strategy and retention | `pickup_verifications`, `pickup_otp_attempts` | **Limited.** Order ID + OTP workflow can be represented, but policy-dependent constraints cannot be selected. |
| Pickup ordering of inspection, any outstanding charge, OTP and completion; packaging inspection rules; pickup deadline and no-show actions | Orders, charges/payments, pickup verification, disputes, audit | **No for complete pickup workflow.** Required payment verification before handover and no auto-cancel on missed deadline are confirmed; exact sequence/outcomes remain open. |
| Reviews eligibility window, target (Seller/Offer), moderation and repeat policy | `seller_reviews`, Orders | **Limited.** 1–5 rating after receipt is confirmed; subject/uniqueness rules are not. |
| Admin permission hierarchy, target-specific action records, audit event scope/correction/retention | `admin_actions`, `audit_events`, permissions | **Limited.** Audit of Seller failure and shortage decisions/actions is confirmed; broader policy must not be assumed. |
| Media storage, access, metadata, retention and deletion; customer location snapshot policy | `media_assets`, `media_links`, locations, Orders | **Limited.** References may be planned, but retention/access and historical snapshot policy remain pending. |
| Currency exclusivity, decimal scale, rounding, tax/withholding | All monetary tables/configuration | **No for production financial constraints.** `NUMERIC(19,4)` and currency code are proposals, not approved money rules. |
| Historical deletion/archival and privacy/legal retention | Accounts, profiles, Offers, Orders, payments, evidence, audit | **No for final deletion policy.** Avoid destructive deletion of transaction histories pending retention decisions. |
| Database hosting/version, connection pooling, backups/recovery and schema migration environments | Prisma/PostgreSQL deployment | **Can be planned separately, not finalized from these business docs.** The current repository does not establish these deployment choices. |

## 8. Prisma Compatibility Review

The existing [Prisma configuration](/home/rabbi/Desktop/marketplace/apps/api/prisma7.config.ts) and empty [Prisma schema](/home/rabbi/Desktop/marketplace/apps/api/prisma/schema.prisma) are Prisma ORM 7-compatible. The schema currently defines PostgreSQL and the explicit-output ESM `prisma-client` generator, with no business models.

### Straightforward mappings

- UUID, text, integer, boolean, JSONB, bytea, decimal, and PostgreSQL timestamp fields can be represented using Prisma scalar types and native type annotations such as `@db.Uuid`, `@db.Text`, `@db.JsonB`, `@db.ByteA`, `@db.Decimal(19, 4)`, `@db.Char(3)`, and `@db.Timestamptz(6)`.
- Candidate primary keys, composite IDs/uniques, standard foreign keys, explicit many-to-many join models, and referential actions can be represented in Prisma. Snake-case table/column mapping can use `@@map`/`@map`.
- Keep unresolved statuses as `String`/PostgreSQL `TEXT` until their vocabularies are approved; avoid introducing Prisma enums for undecided states.
- `NUMERIC` maps to Prisma `Decimal`; avoid JavaScript floating-point arithmetic for money. Confirm amount scale and rounding before data-modeling calculations.
- A custom generated-client output path and build-time `prisma generate` are consistent with the current configuration.

### Awkward or unsupported features

- **PostgreSQL `CHECK`:** Prisma ORM v7's feature matrix lists `CHECK` constraints as not representable in Prisma Schema Language and not managed by Prisma Migrate for PostgreSQL. If approved checks are required, they need reviewed custom migration SQL and an explicit drift/maintenance strategy; this report creates no SQL.
- **Partial/filtered indexes:** Prisma v7 supports `where` for partial indexes as a Preview feature. Idempotency indexes may use it only after enabling/accepting that Preview feature and approving key scope. Standard nullable unique behavior or a custom migration are alternatives; none is selected here.
- **Polymorphic references:** `owner_type/owner_id` and `target_type/target_id` cannot be declared as ordinary Prisma relations or protected by a normal FK to several target models. Prefer typed join/action models if strong referential integrity is required; that is a design choice.
- **Conditional exactly-one target checks:** The `destination_agent_changes` rule “exactly one of booking or Order” is a PostgreSQL check and therefore not directly modeled in Prisma v7; enforce only after review, through custom SQL or a different relation design.
- **Mandatory reverse participation:** A unique FK from Collection Point to Agent can enforce at-most-one point per Agent, but not that every Agent has one. Prisma relations do not remove this relational direction limitation. Preserve mandatory creation with one backend transaction, or separately review a database trigger if database-level enforcement is later required.
- **Cross-row and cross-record rules:** Prisma relations/FKs cannot establish matching Seller/Offer, Offer/Agent, payer/charge, or Shipment/Order business context. Use a single application transaction with validation/locking or an approved composite-FK design.
- **Concurrency and idempotency:** Use Prisma transactions for atomic operations; stock serialization/row locks may require PostgreSQL-specific raw SQL within a transaction or an equivalent conditional update/version strategy. Do not select one before the stock rules are finalized.
- **Defaults and Postgres-specific functions:** Prisma `uuid()` is ORM-side; a PostgreSQL `gen_random_uuid()` default is database-side. The physical proposal permits either. Choose only after deciding required behavior for non-Prisma writers and target PostgreSQL version.
- **Append-only audit, triggers, and deferred constraints:** These are not fully expressed as ordinary Prisma model attributes. Any such requirement needs a reviewed migration/database-permission strategy and an explicit schema-drift plan.

Reference: [Prisma ORM v7 Database Features](https://www.prisma.io/docs/orm/v7/reference/database-features), [Unsupported database features](https://www.prisma.io/docs/orm/v7/prisma-schema/data-model/unsupported-database-features), and [Prisma ORM v7 Indexes](https://www.prisma.io/docs/orm/v7/prisma-schema/data-model/indexes).

## 9. Technical Risks

1. **Over-constraining unresolved policy:** A physical candidate such as a non-null receipt-payment FK or one Destination Agent on both booking and Order can silently choose business cardinality.
2. **Cash/accounting correctness:** Recording a cash payment is not equivalent to custody, remittance, reconciliation, or settlement; those controls remain open.
3. **Stock balance drift:** A ledger plus mutable projections needs complete approved movement semantics and reconciliation ownership. Current post-fulfillment balance meaning is not specified.
4. **Shipment uniqueness versus exceptions:** The confirmed Offer+Destination grouping key could conflict with future-approved replacement/reshipment cases.
5. **Polymorphic integrity gaps:** Media, Admin action, and audit targets are not FK-protected in the proposed generic representation.
6. **Cross-row consistency:** FKs alone do not ensure Offer, Seller, Agent, Customer Order, Shipment, charge, payment, and audit facts refer to the same business event.
7. **Sensitive identity/evidence:** Seller NID, customer contact/location, OTP verification metadata, and media evidence require access, retention, and deletion decisions.
8. **Prisma-managed checks:** PostgreSQL checks/custom indexes/triggers may require custom SQL migrations and manual drift governance; ORM-only validation is not equivalent to database enforcement.
9. **Financial precision:** Proposed Decimal precision does not settle BDT-only policy, cash rounding, delivery allocation, charge amount calculation, or tax/withholding.
10. **Outdated review artifacts:** Carrying forward superseded FDR-02 or treating older readiness findings as current could reopen a business decision that has since been confirmed.

## 10. Recommended Implementation Order

This is a **proposed dependency order**, not implementation authorization. Each stage is conditional on owner approval and completion of its relevant decisions.

1. **Decision baseline:** Reconcile Architecture Approval status; resolve or explicitly defer source conflicts. Mark the current Cash-Booked Seat confirmation rule as settled and remove obsolete readiness-report guidance in a separately authorized documentation update.
2. **Identity and participant model:** Decide identity sharing, role multiplicity, required profile lifecycle, mobile uniqueness, and Seller/Agent/Admin provisioning. Then model accounts, role assignments, profiles, and Agent/Collection Point creation consistency.
3. **Agent geography/operations and media references:** Approve geography, availability, coverage, point history, and evidence storage/access requirements before finalizing associated fields/indexes.
4. **Offers and stock:** Decide Offer edits/snapshots, Product Type/unit/precision, Seat granularity, stock lifecycle, and reconciliation. Then design Offers, bookings, stock ledger/projections and concurrency/idempotency strategy together.
5. **Confirmation, Orders, assignment:** Approve confirmation cardinality/snapshot key, Order creation/composition, Seat allocation, and authoritative Destination Agent. Then map confirmations, snapshots, Orders, allocations, and assignment history.
6. **Handover, Shipment and receiving:** Confirm exception handling and reconcile unique Shipment grouping with lost/partial/reshipment outcomes. Then plan handover, Shipment, Order allocations, Shipment receiving, per-Order receiving, transport costs, and operational issue records.
7. **Charges and cash records:** Approve charge subjects/granularity, payment transaction/allocation rules, cash verification/custody/reconciliation, receipt persistence/cardinality, charge configuration, and maximum validation. Only then finalize charges, transactions, allocations, and receipts; preserve Seller charge separation.
8. **Pickup and disputes:** Decide inspection/payment/OTP/completion ordering, OTP expiry/retry rules, dispute multiplicity and remedies. Then implement the verified-payment gate, pickup verification, attempts, and dispute/issue workflows.
9. **Audit, reviews and settlement:** Approve broader audit policy and Seller review subject/eligibility; define settlement calculation and schedule. Then finalize Admin actions, audit events, reviews, and per-Order settlement records.
10. **Future-only features:** Keep Refund processing and its table outside Pilot V1 implementation unless separately approved for a future phase. Do not introduce Online Payment or provider verification in Pilot V1.
11. **Prisma validation and migrations:** After approved models exist, validate Prisma schema, review generated SQL and custom constraints, test migrations against a disposable PostgreSQL database, and verify transaction and concurrency behaviors before deployment.

## 11. Final Readiness Verdict

**Planning report complete. Prisma schema implementation is not ready to begin.**

The repository foundation is ready for schema planning, and the business documents establish key relationships and operational invariants. However, the physical model still has material unresolved cardinalities and workflows. A clean Prisma schema cannot be finalized without selecting values that the owner has expressly left pending.

The most important decisions to approve or explicitly defer before implementation are:

1. Identity/role multiplicity and profile lifecycle.
2. Seat identity, booking-to-Order composition, and Order creation.
3. Destination Agent authority and change-history semantics.
4. Stock movement lifecycle and Shipment exception model.
5. Charge/payment allocation, cash reconciliation, receipt persistence and cardinality.
6. Pickup/payment/OTP ordering and verification policies.
7. Settlement calculation and operational audit boundaries.
8. Refund policy conflict and architecture approval-status discrepancy.

Cash payment does **not** gate Seller Group Confirmation; preserve that confirmed rule. Refund processing remains future scope, and Online Payment remains excluded from Pilot V1.

No Prisma models, SQL files, migrations, or application code were created or modified. Only this planning report was added.
