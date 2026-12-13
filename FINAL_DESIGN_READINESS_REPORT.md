# Final Design Readiness Review Report — Pilot V1 Marketplace

**Review type:** Read-only design review  
**Scope:** Seven Pilot V1 planning documents listed below  
**Decision boundary:** This report is an assessment and recommendation only. It does not approve business rules, authorize implementation, or replace the source documents.

## 1. Executive Summary

The documents establish a coherent Pilot V1 direction: a modular Node.js backend with PostgreSQL, a Next.js web client, one Agent role performing Collection and Destination functions, and a transaction path from a Direct Seller through collection and local transport to Customer pickup. Individual purchases and Group Buying share the Offer/Seat/Order model; shared Shipments retain individual Order identity.

The business scope is reasonably clear, including the principal exclusions. The conceptual and physical database proposals preserve most confirmed concepts and mark many unresolved relationships as pending. The physical proposal also recommends useful transaction boundaries for stock, confirmation, payment verification, handover, receiving, and pickup.

The design is **not yet sufficiently settled for a dependable implementation baseline**. Several outcomes that change financial records, state transitions, permissions, and fulfillment behavior remain undecided. There are also two material source-document conflicts: pre-confirmation refund wording and Architecture Approval status. The physical design contains at least one important candidate-model inconsistency: `digital_receipts.payment_transaction_id` is declared `NOT NULL` even though receipt-to-payment cardinality is explicitly pending.

This verdict distinguishes:

- **High-level planning:** Can continue around the confirmed transaction flow, scope, and modular-monolith direction.
- **Implementation planning baseline:** Not ready until the critical business decisions and source conflicts below are resolved and the affected documents aligned.
- **Implementation authorization:** Not granted by this review. `BUSINESS_SPECIFICATION.md` §18 leaves it pending.

## 2. Overall Readiness Verdict

**Verdict: NOT READY to baseline a complete implementation plan; READY to continue decision-resolution and high-level planning.**

The documents are useful planning artifacts, but implementers could make materially different choices about cancellation refunds, Cash-Booked Seats, charge/payment allocation, Destination Agent assignment, order completion, shipment exceptions, and administrative authority. Those choices affect database constraints, workflow state machines, financial reconciliation, and API behavior. They must not be silently selected as technical defaults.

### Severity summary

- **BLOCKER:** FDR-01, FDR-02, FDR-03, FDR-04, FDR-05, FDR-06
- **HIGH:** FDR-07, FDR-08, FDR-09, FDR-10, FDR-11, FDR-12, FDR-13, FDR-14
- **MEDIUM:** FDR-15, FDR-16, FDR-17, FDR-18, FDR-19

Severity describes the impact on a consistent Pilot V1 implementation baseline, not the importance of the underlying business.

## 3. Document-by-Document Review

### 3.1 [BUSINESS_SPECIFICATION.md](./BUSINESS_SPECIFICATION.md)

- Serves as the primary source for the marketplace model, roles, Offers, Seats, payment components, fulfillment, pickup, disputes, scope, and pending decisions.
- Clearly establishes important rules such as Seller approval before publishing, immediate stock reservation on booking, Product Price plus Customer Platform Charge being paid together, a separate Delivery Charge, the separate per-Seat Seller Platform Charge, one Agent role, and Order ID plus OTP for pickup.
- Leaves material financial and lifecycle rules unresolved. The most consequential issue is the pre-confirmation cancellation refund language in §11.1 versus broader “Full Refund” wording in the workflow and state-transition documents (FDR-01).
- §18 leaves Architecture Approval and Implementation Authorization pending, conflicting with the status asserted by the architecture document (FDR-06).
- The Delivery Charge estimate/maximum and actual transport cost allocation are both discussed in §8; their calculation rules must remain separate and unresolved where not explicitly confirmed.

### 3.2 [BUSINESS_WORKFLOWS.md](./BUSINESS_WORKFLOWS.md)

- Describes the end-to-end Seller, Offer, purchase, booking/payment, confirmation, handover, shipment, receiving, pickup, dispute/refund, and settlement workflows.
- Generally aligns with the Pilot V1 flow and confirms important responsibility handoffs.
- Identifies the timing conflict between cash payment at Destination Agent and early Seller Group Confirmation; the Cash-Booked Seat outcome remains unresolved (FDR-02).
- Uses broader “Full Refund” wording for pre-confirmation cancellation than the primary specification (FDR-01).
- Correctly leaves the pickup order of inspection, payment, OTP, and completion unresolved; this needs a finalized workflow before implementation (FDR-09).

### 3.3 [STATE_TRANSITIONS.md](./STATE_TRANSITIONS.md)

- Provides proposed lifecycle tables for Offer, Seat, Payment, Customer Order, Shipment, Dispute, and Refund.
- Explicitly identifies incomplete status vocabularies, triggers, actors, and outcomes rather than claiming that all state machines are final.
- Does not yet provide a complete executable transition model for cancellation/expiry, Cash-Booked Seats at early confirmation, Shipment exceptions, payment/charge completion, Order receiving, pickup, refund execution, or settlement. This is a blocker for consistent implementation planning (FDR-03).
- Repeats the pre-confirmation refund wording inconsistency and leaves payment-specific treatment unresolved (FDR-01).

### 3.4 [ROLE_PERMISSION_MATRIX.md](./ROLE_PERMISSION_MATRIX.md)

- Captures confirmed Customer, Seller, Agent, and Admin capabilities and distinguishes explicit permissions from unspecified ones.
- Correctly models collection and destination responsibilities as functions of the same Agent role.
- Leaves material permissions unresolved, including role combinations, Admin overrides and decision hierarchy, some cancellation/refund actions, sensitive customer-data access, and operational reporting. These gaps affect authorization and audit behavior (FDR-07).
- The matrix should be reconciled with workflow actors and architecture authorization boundaries before implementation planning is baselined.

### 3.5 [ARCHITECTURE_DESIGN.md](./ARCHITECTURE_DESIGN.md)

- Proposes a modular monolith, Node.js backend, PostgreSQL, Next.js frontend, and replaceable boundaries for external integrations. This is a suitable high-level direction for the described Pilot V1 workflows.
- Identifies payment, SMS/OTP, storage, and payout integrations and records multiple integration and operational choices as pending.
- Its “Approved for Database Design” status conflicts with `BUSINESS_SPECIFICATION.md` §18, which marks Architecture Approval pending (FDR-06).
- The high-level architecture does not settle the authoritative assignment level, financial transaction rules, full state machines, or deployment/security/operability decisions. Those gaps are not a reason to adopt an alternative architecture, but they prevent a reliable implementation baseline.

### 3.6 [DATABASE_DESIGN.md](./DATABASE_DESIGN.md)

- Defines conceptual entities and relationships for identity, Offers, Seats, Orders, Shipments, finances, disputes, and operations.
- Correctly calls out pending cardinalities, constraints, and questions rather than presenting a finalized schema.
- The conceptual model is broadly consistent with the physical proposal’s major entity groups. Remaining decisions include Seat identity, Order composition and creation timing, assignment authority, charge/payment cardinalities, Shipment exceptions, and financial lifecycle details.
- Any conceptual cardinality marked pending must remain pending when translating the design to physical constraints (FDR-04, FDR-05, FDR-08, FDR-12).

### 3.7 [PHYSICAL_DATABASE_DESIGN.md](./PHYSICAL_DATABASE_DESIGN.md)

- Provides a candidate PostgreSQL decomposition, keys, constraints, indexes, ERD, and transaction recommendations; it is expressly a planning proposal.
- Strong points include preserving separate Order identity in shared Shipments, representing confirmation-time Seat/evidence snapshots, separating Shipment-level and Order-level receiving, separating estimated Customer Delivery Charge from actual transport cost allocation, and recommending atomic stock/financial operations.
- It consistently leaves Seller Group Confirmation cardinality out of the ERD and marks Destination Agent authority, Cash-Booked Seat treatment, charge/payment mapping, and receipt/payment cardinality as pending.
- **FDR-12:** `digital_receipts.payment_transaction_id` is nevertheless specified as `NOT NULL` in §4.4. That column shape requires every receipt row to reference one Payment Transaction, notwithstanding the prose and ERD’s deliberate omission of a cardinality edge. The candidate must be revised or explicitly treated as an unresolved alternative before it can guide implementation.
- `AGENT_PROFILES ||--|| AGENT_COLLECTION_POINTS` in §14 represents mandatory participation that the FK and `UNIQUE` constraint alone cannot enforce. §4.1 and §10 correctly explain that mandatory profile-plus-point creation is maintained transactionally. Implementation must preserve that atomic creation path or explicitly revisit the enforcement approach; no change to the confirmed fixed-point concept is implied.
- The unique Shipment key expresses the confirmed grouping rule, but the physical constraint needs a reviewed exception strategy before implementation if lost, partial, or reshipment cases are to be supported (FDR-08).
- Common `id` and `created_at` columns are explicitly declared once in §4 and omitted from individual table rows; no accidental duplication was identified in the current table catalog.

## 4. Business Rule Consistency Findings

### FDR-01 — Pre-confirmation refund wording conflicts

- **Severity:** BLOCKER
- **Relevant documents/sections:** `BUSINESS_SPECIFICATION.md` §11.1; `BUSINESS_WORKFLOWS.md` §11; `STATE_TRANSITIONS.md` §7 and “Contradictions and missing transitions”; `PHYSICAL_DATABASE_DESIGN.md` §15 “Source-document inconsistencies and gaps”
- **Exact issue:** The specification says Product Price is refunded in full before Seller Group Confirmation while Customer Platform Charge and Delivery Charge eligibility remain pending. The workflow and transition material use broader “Full Refund” wording, which can mean more than Product Price.
- **Why it matters:** Refund amounts, charge reversals, payment allocations, receipts, and customer-facing outcomes depend on which wording is intended. A database or API cannot safely infer the refund components.
- **Recommended resolution:** Product owner clarifies the intended refundable components and method-specific outcomes in the primary specification, then aligns the workflow and transition documents. Until then, preserve both statements as a source conflict and do not implement a broader interpretation.
- **Resolution type:** Business decision and documentation correction; currently a source-document conflict.

### FDR-02 — Cash-Booked Seat eligibility at early confirmation is unresolved

- **Severity:** BLOCKER
- **Relevant documents/sections:** `BUSINESS_SPECIFICATION.md` §§5.4, 6.4; `BUSINESS_WORKFLOWS.md` §§5–6; `STATE_TRANSITIONS.md` §§2–3; `PHYSICAL_DATABASE_DESIGN.md` §§4.2, 10, 15
- **Exact issue:** The Seller may confirm before the payment deadline, while a Customer may pay cash at the Destination Agent. The documents do not decide whether a Cash-Booked Seat can be included, excluded, cancelled, or handled in another way at early confirmation.
- **Why it matters:** This determines which Seats are included in the immutable confirmation snapshot, how stock is released, what payment evidence is required, and which state transitions are valid.
- **Recommended resolution:** Decide the eligibility and outcome for each relevant timing case, including whether confirmation may occur while cash payment is outstanding. Update workflow and state-transition tables before defining implementation behavior. Do not infer a mandatory verified-payment rule from the proposed evidence snapshot.
- **Resolution type:** Business decision.

### FDR-03 — Core lifecycle outcomes are incomplete

- **Severity:** BLOCKER
- **Relevant documents/sections:** `STATE_TRANSITIONS.md` §§1–7 and “Contradictions and missing transitions”; `BUSINESS_SPECIFICATION.md` §§5–11, 16; `BUSINESS_WORKFLOWS.md` §§3–12
- **Exact issue:** Several states, transition triggers, responsible actors, and outcomes are explicitly pending. Gaps affect Offer publication/expiry, Seat cancellation and payment timing, Order creation/completion, Shipment failure/partial receipt, dispute resolution, refund processing, and settlement.
- **Why it matters:** Without a complete approved transition model, separate modules may implement incompatible states or allow impossible/irreversible operations.
- **Recommended resolution:** Approve state vocabularies and transition tables for each in-scope lifecycle, including actor, trigger, guards, financial/stock effects, retry behavior, and terminal outcomes. Keep unresolved business outcomes marked pending rather than filling them in technically.
- **Resolution type:** Business decisions and documentation completion.

### FDR-04 — Charge, payment, and eligibility mapping is not finalized

- **Severity:** BLOCKER
- **Relevant documents/sections:** `BUSINESS_SPECIFICATION.md` §§6–8; `BUSINESS_WORKFLOWS.md` §§5–7, 10; `DATABASE_DESIGN.md` §§6–9; `PHYSICAL_DATABASE_DESIGN.md` §§4.2, 4.4, 10–11, 15
- **Exact issue:** The documents distinguish Product Price, Customer Platform Charge, Customer Delivery Charge, and Seller Platform Charge, but do not finalize charge row granularity, Seat/booking/Order mapping, payment-to-charge cardinality, partial payment, payment aggregation, or which observed evidence qualifies a Seat for confirmation.
- **Why it matters:** These choices determine what “paid” means, how charge verification gates handover and pickup, what evidence is snapshotted, and how financial reconciliation works.
- **Recommended resolution:** Approve a charge/payment mapping for each charge type, including subject, payer, granularity, allocation cardinalities, partial-payment policy, verification authority, and eligibility conditions. Keep the Seller Platform Charge separate from Customer-side confirmation evidence.
- **Resolution type:** Business decision, followed by technical modeling.

### FDR-05 — Destination Agent authority remains unresolved

- **Severity:** BLOCKER
- **Relevant documents/sections:** `BUSINESS_SPECIFICATION.md` §4; `BUSINESS_WORKFLOWS.md` §§3–4, 8–10; `DATABASE_DESIGN.md` §§4, 8–9; `PHYSICAL_DATABASE_DESIGN.md` §§4.2, 9–10, 15
- **Exact issue:** The design retains candidate assignment fields on both `seat_bookings` and `customer_orders`, but does not choose which is authoritative. History may refer to either a booking or an Order, and Shipment grouping follows the eventual assignment.
- **Why it matters:** Independent authorities could disagree, causing an Order to be assigned to one Agent while its Shipment, history, or collection instructions point to another.
- **Recommended resolution:** Decide booking-level or Order-level authority. Specify whether the other value is derived or a defined snapshot, when it is captured/refreshed, what happens on changes, how change history identifies its subject, and how Shipment grouping uses the authoritative value. Preserve the requirement for Admin approval on post-confirmation changes.
- **Resolution type:** Business decision with technical consequences.

### FDR-06 — Architecture Approval and Implementation Authorization status conflict

- **Severity:** BLOCKER
- **Relevant documents/sections:** `ARCHITECTURE_DESIGN.md` status line; `BUSINESS_SPECIFICATION.md` §18
- **Exact issue:** The architecture document says “Approved for Database Design,” while the primary specification marks Architecture Approval pending and Implementation Authorization pending.
- **Why it matters:** Readers may incorrectly treat the architecture or design as approved for downstream work. This is a governance ambiguity, not a technical authorization that can be inferred from this review.
- **Recommended resolution:** The product owner clarifies the intended approval status and updates the documents consistently. Keep implementation authorization pending unless separately and explicitly granted.
- **Resolution type:** Approval decision and documentation correction; currently a source-document conflict.

### FDR-07 — Role and administrative permission gaps affect core operations

- **Severity:** HIGH
- **Relevant documents/sections:** `ROLE_PERMISSION_MATRIX.md` §§“Permissions”, “Permission constraints and exclusions”, “Permission gaps requiring decisions”; `BUSINESS_SPECIFICATION.md` §§2–3, 10, 13; `ARCHITECTURE_DESIGN.md` §§3, 7
- **Exact issue:** Permissions remain unspecified for some Admin overrides and reporting, sensitive Customer information access, some cancellation/refund actions, and role combinations. Agent action boundaries also require consistent mapping to Collection and Destination functions.
- **Why it matters:** Authorization is cross-cutting. Implementing permissive defaults can expose customer data or allow a role to perform unapproved financial or fulfillment actions.
- **Recommended resolution:** Approve role combinations, action-level permissions, Admin decision/override boundaries, reporting access, data visibility, and any dual-control requirements. Align the matrix with workflow actors and architecture enforcement. Do not treat role assignment as an authorization grant.
- **Resolution type:** Business/security-policy decision and documentation correction.

### FDR-08 — Confirmed Shipment grouping has unresolved exception behavior

- **Severity:** HIGH
- **Relevant documents/sections:** `BUSINESS_SPECIFICATION.md` §9.4; `BUSINESS_WORKFLOWS.md` §8; `DATABASE_DESIGN.md` §§4, 6–8; `PHYSICAL_DATABASE_DESIGN.md` §§1, 4.3, 6, 12, 15
- **Exact issue:** The confirmed grouping is one Shipment per Product Offer plus Destination Agent. Lost Shipment, Partial Fulfillment, and Reshipment outcomes remain pending, while the physical design proposes a unique constraint on that pair.
- **Why it matters:** An exception may require a replacement or additional Shipment that the unique constraint would prohibit. Silently weakening the confirmed grouping rule or adding a bypass would be an unapproved business change.
- **Recommended resolution:** Decide the exception and recovery model, then determine whether the unique key remains sufficient, needs a lifecycle/version dimension, or requires another approved representation. Do not relax the constraint before that review.
- **Resolution type:** Business decision followed by technical design.

### FDR-09 — Pickup completion sequence and outstanding-payment definition are incomplete

- **Severity:** HIGH
- **Relevant documents/sections:** `BUSINESS_SPECIFICATION.md` §§9.6–9.8; `BUSINESS_WORKFLOWS.md` §10; `STATE_TRANSITIONS.md` §4; `ROLE_PERMISSION_MATRIX.md` permissions for Customer pickup; `PHYSICAL_DATABASE_DESIGN.md` §§10, 12
- **Exact issue:** Pickup requires Order ID and OTP, and outstanding required payments must be verified before completion, but the order of inspection, Delivery Charge collection, OTP verification, and completion is pending. The exact set of required payments and post-deadline behavior are also incomplete.
- **Why it matters:** Sequence affects whether an OTP is consumed when payment fails, how retries work, whether a Customer can inspect before payment, and how a dispute interrupts completion.
- **Recommended resolution:** Approve the pickup sequence, payment prerequisites, OTP issuance/expiry/retry rules, dispute interaction, and overdue pickup outcomes; reflect them in workflow and transition tables.
- **Resolution type:** Business decision.

## 5. Workflow and State Transition Findings

### FDR-10 — Seller approval and Offer publication lifecycle need complete outcomes

- **Severity:** HIGH
- **Relevant documents/sections:** `BUSINESS_SPECIFICATION.md` §§3, 5; `BUSINESS_WORKFLOWS.md` §§1–2; `STATE_TRANSITIONS.md` §1; `ROLE_PERMISSION_MATRIX.md` Seller approval and Offer permissions
- **Exact issue:** The confirmed guard is that an approved Seller is required before publishing, but Seller onboarding/approval vocabulary and rejection, resubmission, suspension, and Offer edit/version behavior are incomplete.
- **Why it matters:** Offer publishing, edits after booking starts, and seller eligibility checks need consistent guards and auditable outcomes.
- **Recommended resolution:** Finalize Seller and Offer lifecycles and the Admin actions/permissions that change them. Preserve the approved-Seller-before-publishing guard.
- **Resolution type:** Business decision and documentation completion.

### FDR-11 — Handover and settlement financial lifecycle is not fully specified

- **Severity:** HIGH
- **Relevant documents/sections:** `BUSINESS_SPECIFICATION.md` §§7, 9.2, 10; `BUSINESS_WORKFLOWS.md` §§7, 12; `STATE_TRANSITIONS.md` §§3–4; `PHYSICAL_DATABASE_DESIGN.md` §§4.3–4.4, 9–11
- **Exact issue:** The per-Seat Seller Platform Charge and its verification before Seller-to-Collection-Agent handover are established, as is settlement eligibility per completed Order. Charge granularity, partial/failed handover behavior, settlement calculation, deductions, payout schedule, retries, and adjustments remain unresolved.
- **Why it matters:** The physical proposal can preserve events but cannot determine the payable amount, what a completed handover means under partial supply, or how/when funds are released.
- **Recommended resolution:** Approve charge-to-Seat mapping and handover failure/partial outcomes, then define settlement formula, release timing, deductions, adjustment/retry rules, and payout evidence. Keep the nullable handover FK as optional traceability unless the approved model says otherwise.
- **Resolution type:** Business decision, then technical design.

### FDR-12 — Receipt-to-payment candidate column contradicts pending cardinality

- **Severity:** HIGH
- **Relevant documents/sections:** `BUSINESS_SPECIFICATION.md` §§6–7; `BUSINESS_WORKFLOWS.md` §§5, 7; `DATABASE_DESIGN.md` §§6, 9; `PHYSICAL_DATABASE_DESIGN.md` §§4.4, 11, 14–15
- **Exact issue:** The physical proposal declares `digital_receipts.payment_transaction_id UUID NOT NULL`, which requires each receipt to reference exactly one transaction. Its prose and ERD correctly say receipt-to-payment cardinality is pending and that a multi-transaction receipt may require a junction table.
- **Why it matters:** The table column itself is more restrictive than the unresolved model, even though no ERD edge is drawn. Implementers could read the column catalog as the selected cardinality.
- **Recommended resolution:** Keep the field as an explicitly provisional alternative, or revise the candidate design so it does not prescribe a mandatory single-transaction mapping until the owner decides. If multiple transactions per receipt are approved, model that mapping explicitly. Do not add a uniqueness constraint or select the business cardinality in this review.
- **Resolution type:** Technical design/documentation correction, dependent on a business decision.

### FDR-13 — Delivery Charge estimation, actual cost, and allocation formula must remain distinct

- **Severity:** HIGH
- **Relevant documents/sections:** `BUSINESS_SPECIFICATION.md` §§8.1–8.3; `BUSINESS_WORKFLOWS.md` §8 and pending decisions; `STATE_TRANSITIONS.md` §4; `PHYSICAL_DATABASE_DESIGN.md` §§4.4, 11, 15
- **Exact issue:** Customer Delivery Charge estimation and Admin maximum, actual local transport cost, and the Product Type + Quantity basis for allocating actual transport cost are related but distinct. The exact formulas and reconciliation remain pending. Similar Product Type + Quantity language across the concepts risks being treated as one formula.
- **Why it matters:** Conflating estimated Customer charges with actual cost allocation could result in an unapproved customer charge or incorrect financial reporting. The confirmed maximum must not be exceeded, and the Customer must not be charged extra when actual transport cost is higher.
- **Recommended resolution:** Preserve separate inputs, configuration, and records for the estimate, collected Delivery Charge, actual transport cost, and actual-cost allocation. Approve the estimation formula/configuration and actual-cost allocation/reconciliation formula separately.
- **Resolution type:** Business decision and documentation precision.

### FDR-14 — Cash custody and financial reconciliation are underspecified

- **Severity:** HIGH
- **Relevant documents/sections:** `BUSINESS_SPECIFICATION.md` §§6–8, 11; `BUSINESS_WORKFLOWS.md` §§5, 7, 10, 12; `ROLE_PERMISSION_MATRIX.md` cash operations; `DATABASE_DESIGN.md` §§6–9; `PHYSICAL_DATABASE_DESIGN.md` §§10–11, 15
- **Exact issue:** Cash can be recorded by Agents and the design separates online verification, but custody, remittance, reconciliation ownership, mismatch handling, and related audit controls remain pending.
- **Why it matters:** A payment record alone does not establish where cash is held, whether it was remitted, or how a discrepancy is resolved. This affects financial control and operational accountability.
- **Recommended resolution:** Define cash custody and handoff responsibility, reconciliation frequency/ownership, evidence, discrepancy workflow, and permissions before implementing cash collection. Do not infer a fund-flow policy from the proposed payment tables.
- **Resolution type:** Business/operational control decision.

### FDR-15 — Order composition and booking-to-Order transformation remain open

- **Severity:** MEDIUM
- **Relevant documents/sections:** `BUSINESS_SPECIFICATION.md` §§5–6; `BUSINESS_WORKFLOWS.md` §§3–6; `DATABASE_DESIGN.md` §§4, 8–9; `PHYSICAL_DATABASE_DESIGN.md` §§4.2, 9, 12, 15
- **Exact issue:** The design proposes `order_seat_allocations`, but the exact Order creation trigger, whether a booking can split across Orders, whether an Order can combine bookings, and whether an Order can contain multiple Offers remain pending.
- **Why it matters:** These decisions affect charge subject, assignment authority, Shipment allocation, pickup, disputes, and settlement joins.
- **Recommended resolution:** Define Order creation and composition rules, then validate the physical allocation model and cross-record checks against them before schema approval.
- **Resolution type:** Business decision and technical modeling.

## 6. Architecture Findings

### FDR-16 — High-level architecture is suitable, but operational and integration decisions remain

- **Severity:** MEDIUM
- **Relevant documents/sections:** `ARCHITECTURE_DESIGN.md` §§1–8; `BUSINESS_SPECIFICATION.md` §14
- **Exact issue:** A modular monolith with Node.js, PostgreSQL, and a Next.js client can support the confirmed workflows. However, authentication/session strategy, deployment topology, backup/recovery, observability, background processing, file/media storage, payment integration behavior, OTP provider behavior, and operational security controls are not all finalized.
- **Why it matters:** These decisions affect reliability and integration boundaries, but most can be planned after business rules and approval status are reconciled. The current high-level architecture alone is not an executable deployment plan.
- **Recommended resolution:** Preserve the modular-monolith direction unless new requirements contradict it. Create a technical decision record for the necessary MVP infrastructure and provider boundaries after confirming approval and business-dependent flows; do not introduce queues or services without need.
- **Resolution type:** Technical decision and documentation completion.

## 7. Database and Physical Database Findings

### FDR-17 — Physical design correctly flags many unresolved relationships, but implementation constraints need a final cross-check

- **Severity:** MEDIUM
- **Relevant documents/sections:** `DATABASE_DESIGN.md` §§3–9; `PHYSICAL_DATABASE_DESIGN.md` §§4–10, 14–15
- **Exact issue:** The physical proposal generally maintains conceptual pending decisions and recommends atomic checks where simple foreign keys cannot establish same-transaction consistency. Cross-row checks include Seller/Offer ownership, handover Seller and Agent matching, Shipment/Order Offer and Agent matching, payer/charge/receipt context, and confirmation evidence consistency. Some resulting keys/cardinalities remain candidates.
- **Why it matters:** A FK proves referenced-row existence, not that records belong to the same business transaction. Omitting these validations could create internally consistent rows that describe an invalid marketplace event.
- **Recommended resolution:** After the business decisions are settled, produce a constraint/transaction matrix showing which invariants use FK/unique/check constraints and which require one backend transaction and locking. Validate it against the approved order, charge, and assignment mappings.
- **Resolution type:** Technical decision and implementation-planning task.

### FDR-18 — Stock lifecycle and opening-stock reconciliation remain incomplete

- **Severity:** MEDIUM
- **Relevant documents/sections:** `BUSINESS_SPECIFICATION.md` §§5.1–5.5; `BUSINESS_WORKFLOWS.md` §§3–6; `DATABASE_DESIGN.md` §§6–7; `PHYSICAL_DATABASE_DESIGN.md` §§4.2, 6–7, 10, 15
- **Exact issue:** The physical proposal recommends an append-oriented stock ledger, an atomic opening movement, Offer-level serialization for booking/confirmation, and projection reconciliation. The complete movement vocabulary, post-fulfillment reserved/available semantics, active-Seat counting rule, and reconciliation ownership are pending.
- **Why it matters:** Reservation and release are confirmed, but an incomplete ledger model could produce incorrect balances or allow duplicate opening movements after retries.
- **Recommended resolution:** Retain atomic creation/booking/release and idempotent retry recommendations. Approve stock lifecycle events and reconciliation ownership before defining final constraints or deriving total stock from balance buckets.
- **Resolution type:** Business decision for lifecycle; technical decision for enforcement/reconciliation.

### FDR-19 — Mandatory Agent Collection Point participation relies on application transaction

- **Severity:** MEDIUM
- **Relevant documents/sections:** `BUSINESS_SPECIFICATION.md` §§2.3, 3.3; `DATABASE_DESIGN.md` entity relationships; `PHYSICAL_DATABASE_DESIGN.md` §§4.1, 9–10, 14
- **Exact issue:** The ERD shows mandatory one-to-one Agent Profile to Collection Point participation. The table’s `NOT NULL UNIQUE` Agent FK enforces that every point belongs to one Agent and that an Agent has at most one point, but it does not enforce that every Agent has a point. The proposal relies on atomic backend creation if mandatory participation is retained.
- **Why it matters:** Other write paths or administrative tooling could create an Agent profile without the required fixed point unless they follow the same transaction boundary.
- **Recommended resolution:** Preserve the confirmed fixed Collection Point per Agent. Ensure every Agent creation path atomically creates the required point, or review a database-enforced reverse-participation mechanism if that becomes a requirement. Do not mistake the current FK for a database-enforced mandatory one-to-one.
- **Resolution type:** Technical integrity decision; the business concept is confirmed.

## 8. Financial Integrity Findings

Financial findings are cross-referenced to avoid duplicating their full issue statements:

- **FDR-01 — Refund components conflict:** resolve Product Price versus broader “Full Refund” wording before implementing refunds.
- **FDR-02 — Cash-Booked Seat eligibility:** do not assume every confirmation snapshot requires verified allocation evidence; the qualification rule and Cash treatment remain pending.
- **FDR-04 — Charge/payment mapping:** decide granularity, payer/subject mapping, allocations, partial payments, and eligibility before finalizing financial constraints.
- **FDR-11 — Seller charge/handover/settlement:** preserve the separate Seller Platform Charge and verification gate; decide the mapping and settlement calculation/schedule.
- **FDR-12 — Receipt/payment cardinality:** correct the mandatory single-transaction candidate column or keep it explicitly provisional until a decision.
- **FDR-13 — Delivery estimate vs actual-cost allocation:** separate the customer estimate/maximum from actual transport cost and its confirmed Product Type + Quantity allocation basis; exact formulas remain pending.
- **FDR-14 — Cash custody/reconciliation:** define custody, remittance, discrepancy handling, and operational ownership.

### Confirmed financial distinctions to preserve

1. Customer Product Price and Customer Platform Charge are paid together; Delivery Charge is separately tracked.
2. Seller Platform Charge is a separate Seller obligation, fixed per Seat, associated with Seller-to-Collection-Agent handover; it must not be treated as Customer payment evidence for Seller Group Confirmation.
3. Online payment verification is not an Agent’s manual approval; cash receipt is recorded by an Agent according to the approved flow.
4. Customer Delivery Charge must not exceed the Admin-configured maximum; the Customer must not be charged extra because actual transport cost is higher.
5. Product Type + Quantity is the confirmed basis for allocating **actual local transport cost**. Its exact formula is pending.
6. Seller settlement eligibility is per completed Customer Order; calculation, deductions, schedule, and payout behavior are pending.
7. Refund amounts and components must not be computed from an assumed policy.

These are not a substitute for approving payment cardinalities, allocation rules, refund policy, settlement rules, or cash reconciliation.

## 9. Pilot V1 Scope Verification

The documents consistently position the following as **outside current Pilot V1 implementation scope**:

| Excluded feature | Review result |
|---|---|
| Reseller own-stock and virtual-store models | Excluded from the Pilot V1 physical proposal; retained as future roadmap concepts. |
| Seat Transfer | Excluded; no transfer workflow/table is proposed. |
| Separate Delivery Partner role | Excluded; local transport is arranged through the Agent workflow. |
| Home Delivery | Excluded; pickup is at the Destination Agent. |
| Customer Product Requests | Excluded from Pilot V1; retained as later scope. |
| Perishable products | Excluded from initial product scope. |
| Marketplace AI features | Excluded. |
| React Native implementation | Future phase; current client direction is Next.js web. |

No material scope expansion into these excluded areas was identified in the seven documents reviewed. The physical design explicitly says no corresponding Pilot V1 tables are proposed. This review does not remove these concepts from the long-term roadmap.

## 10. Critical Blockers

The following must be resolved before a complete Pilot V1 implementation plan can be baselined:

1. **FDR-01:** Resolve the pre-confirmation refund source conflict and specify refundable components.
2. **FDR-02:** Decide how Cash-Booked Seats are treated when Seller Group Confirmation occurs before payment at the Destination Agent.
3. **FDR-03:** Complete the in-scope lifecycle transitions and outcomes sufficiently to define valid state changes.
4. **FDR-04:** Approve the charge/payment/Seat mapping and evidence eligibility rules needed for booking, confirmation, handover, and pickup.
5. **FDR-05:** Choose the authoritative Destination Agent assignment level and define its history/snapshot behavior.
6. **FDR-06:** Reconcile Architecture Approval status with the primary specification; keep implementation authorization explicitly separate.

High-severity decisions in FDR-07 through FDR-14 also need resolution before the affected workflows can be implemented safely, even if they do not prevent continued high-level planning.

## 11. Important Decisions Required Before Implementation

The product owner should approve or explicitly defer the following decisions. “Defer” must be accompanied by a safe boundary that prevents the affected flow from being implemented as if a default had been approved.

1. **Refund policy:** Components, eligibility, timing, method, and wording for pre-confirmation Customer cancellation; distinguish Product Price, Customer Platform Charge, and Delivery Charge.
2. **Cash-Booked Seat:** Whether and under what conditions it qualifies for Seller Group Confirmation before cash payment; resulting cancellation, stock-release, and snapshot behavior.
3. **Lifecycle transitions:** Complete Offer, Seat, payment, Order, Shipment, dispute, refund, and settlement states, triggers, guards, actors, and terminal outcomes.
4. **Financial mapping:** Charge subjects and granularity; payment-to-charge and charge-to-Seat/booking/Order cardinalities; partial/multiple payment behavior; payment verification and eligibility rules.
5. **Destination Agent assignment:** Booking-level or Order-level authority; derived/snapshot value definition; history target; change timing; Admin approval and Shipment grouping behavior.
6. **Roles and permissions:** Permitted role combinations, Admin approval/override hierarchy, sensitive-data access, reporting access, cash operations, and role-specific profile requirements.
7. **Shipment exceptions:** Lost Shipment, partial fulfillment/receipt, reshipment, and how they coexist with one Shipment per Offer + Destination Agent.
8. **Pickup:** Required-payment definition; inspection/payment/OTP/completion order; OTP expiry, retries, resend/supersession, and overdue pickup outcome.
9. **Seller operations:** Seller/Agent onboarding and approval states; Offer edits after bookings begin; Seller delay and partial handover outcomes.
10. **Order formation:** Creation trigger and whether bookings/Seats may split across Orders or an Order may combine bookings or Offers.
11. **Delivery and transport:** Customer estimation method/configuration and maximum separately from actual-cost allocation formula, comparison level, and reconciliation.
12. **Cash and settlement:** Cash custody/remittance/reconciliation; Seller settlement formula, deductions, schedule, payout attempts, and adjustments.
13. **Receipts:** Persistence decision, required receipt contexts, receipt-to-payment cardinality, and idempotency scope.
14. **Reviews and disputes:** Review subject/eligibility/moderation and dispute multiplicity, evidence, remedies, and resolution lifecycle.
15. **Approval status:** Confirm the architecture/database-design approval status and separately decide whether implementation is authorized. This report grants neither.

## 12. Non-Blocking Improvements

These are recommendations for planning quality, not new business rules:

- Maintain one traceable decision log linking each approved rule to the affected workflow, state transition, role permission, conceptual entity, physical constraint, and test scenario.
- Add a cross-document traceability matrix after the pending decisions are resolved, particularly for financial invariants and permission checks.
- Define the technical operations baseline: authentication/session handling, secrets management, database backup/restore, monitoring, error reporting, audit access, and media retention.
- Specify integration contracts and failure/retry behavior for payment, SMS/OTP, storage, and payout providers without coupling the domain model to one vendor.
- Validate the proposed indexes against actual API query patterns and measured PostgreSQL plans; do not treat the proposal’s index list as a migration checklist.
- Review polymorphic references (`media_links`, `admin_actions`, `audit_events`) against the required referential-integrity and audit needs before physical schema approval.
- Preserve common `id`/`created_at` conventions once per table; the current physical proposal clearly states these are omitted from table-specific column lists.
- Remove the duplicate Product Type + Quantity allocation wording in `BUSINESS_SPECIFICATION.md` §8.3 during a separately authorized source-document cleanup; it appears editorial, not a distinct rule.

## 13. Source Document Conflicts

### FDR-01 — Refund language

`BUSINESS_SPECIFICATION.md` §11.1 and `BUSINESS_WORKFLOWS.md` §11 / `STATE_TRANSITIONS.md` §7 are not safely interchangeable. The former specifies a full Product Price refund while other fee eligibility remains pending; the latter use broader “Full Refund” wording. **Do not reconcile without product-owner approval.**

### FDR-06 — Architecture approval status

`ARCHITECTURE_DESIGN.md` states “Approved for Database Design,” but `BUSINESS_SPECIFICATION.md` §18 marks Architecture Approval pending and Implementation Authorization pending. **Do not treat the architecture marker as implementation authorization.**

### FDR-13 — Delivery estimate and actual transport allocation

The shared Product Type + Quantity wording can be read as a common calculation, but only the actual transport cost allocation basis is confirmed as Product Type + Quantity, with exact formula pending. Customer Delivery Charge estimation and its Admin-configured maximum are distinct. The current physical proposal correctly separates the concepts; preserve that distinction in the other documents and any later implementation plan.

### Editorial and completeness notes

- `BUSINESS_SPECIFICATION.md` §8.3 repeats the actual transport allocation basis and pending formula. This is documented as editorial duplication, not resolved in this review.
- The design contains multiple pending rules by design. Their presence is not itself a source conflict; the risk arises only if another document or a physical constraint silently treats them as approved.

## 14. Final Implementation Readiness Checklist

This checklist is an assessment gate, not authorization.

- [ ] Resolve FDR-01 refund wording and document the approved refund components.
- [ ] Resolve FDR-02 Cash-Booked Seat treatment at early Seller Group Confirmation.
- [ ] Complete the relevant state machines and workflow outcomes (FDR-03).
- [ ] Approve charge, payment, allocation, and Seat eligibility mapping (FDR-04).
- [ ] Select the authoritative Destination Agent assignment level and consistent history behavior (FDR-05).
- [ ] Reconcile Architecture Approval and Implementation Authorization status (FDR-06).
- [ ] Finalize roles, role combinations, and Admin/Agent permission boundaries (FDR-07).
- [ ] Decide Shipment exception behavior and reconcile it with the proposed unique key (FDR-08).
- [ ] Approve pickup payment/inspection/OTP sequence and challenge behavior (FDR-09).
- [ ] Complete Seller/Offer approval and editing lifecycle (FDR-10).
- [ ] Define Seller handover partial/failure behavior and settlement calculations/schedule (FDR-11).
- [ ] Align the Digital Receipt candidate columns with the approved receipt/payment cardinality (FDR-12).
- [ ] Keep Delivery Charge estimation separate from actual-cost allocation and approve formulas independently (FDR-13).
- [ ] Define cash custody and reconciliation controls (FDR-14).
- [ ] Decide Order creation/composition and confirm its effect on Shipment and finance mappings (FDR-15).
- [ ] Complete the MVP technical operations and external-integration plan (FDR-16).
- [ ] Produce a final cross-record integrity/transaction matrix for the approved model (FDR-17).
- [ ] Approve stock lifecycle events and reconciliation ownership (FDR-18).
- [ ] Ensure all Agent profile creation paths atomically create the required fixed Collection Point, or approve another enforcement approach (FDR-19).
- [ ] Re-review all seven documents for consistency after approved decisions.
- [ ] Obtain explicit implementation authorization separately; this review does not provide it.

**Final determination:** The Pilot V1 direction and high-level architecture are coherent enough to continue planning and decision resolution. The design is not ready to serve as a complete implementation baseline until the blockers and affected high-severity decisions are resolved and the source documents are aligned.
