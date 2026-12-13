# Pilot V1 MVP Business Baseline — Proposed

**Status:** Proposed for Project Owner review
**Scope:** Simplified Pilot V1 business and database planning; no implementation authorization
**Source precedence:** This baseline reflects the latest Project Owner direction in this phase. It does not replace or edit the original business/design documents. Where the latest direction is silent, prior explicit rules are retained only when they do not conflict; unresolved details remain `PENDING DECISION`.

## 1. Confirmed MVP Business Flow

**Direct Seller → Agent 1 → Agent 1's personal vehicle → Agent 2 → Customer Pickup**

1. A Seller publishes a Product Offer.
2. An Individual Purchase has one Customer-created Order under that Customer's identity. In Group Buying, the participating members collectively create one Order; that Order retains the identity of every participating member. It is not split into a separate Order per member.
3. The Seller hands products to Agent 1. Agent 1 operates in or near the Seller's location, records the handover, and may collect products for multiple Customer Orders together.
4. Agent 1 transports the collected products in a personal vehicle to Agent 2, who operates in the Customers' area.
5. Agent 2 receives the products and manages Customer pickup.
6. The Customer collects the product from Agent 2 and pays in cash at pickup, consistent with the previously confirmed cash-at-pickup policy. Product Price, Platform Charge, and Delivery Charge remain distinct components; who pays each component and how it is allocated are **PENDING DECISION**. A basic cash-payment record remains sufficient for the MVP.

Agent 1 and Agent 2 are separate operational participants in this movement. Agent 1's collection of multiple Orders together does not combine the underlying Customer Orders; each remains identifiable within the Shipment.

The existing business documents additionally confirm that booking reserves stock, a Seller may confirm active bookings without booking-time payment, and payment status does not determine Seller Group Confirmation eligibility. These rules align with the latest direction and are retained. The existing Order ID and OTP pickup procedure is also retained as a Pilot V1 requirement unless the Project Owner explicitly changes it; OTP expiry, retry, and related policies remain **PENDING DECISION**.

The confirmed cash movement after Customer cash collection is **Agent 2 → Vehicle Driver → Agent 1**. The cash is passed by Agent 2 through the vehicle driver to Agent 1. The final Seller payout procedure is **PENDING DECISION**.

## 2. Proposed Final MVP Feature Scope

This is the recommended MVP baseline, not a change to the original source documents.

### Core MVP scope

- Customer, Seller, Agent, and Admin participation needed for the purchase and fulfillment flow. Seller approval before publishing remains as stated in the existing business documents.
- Seller Product Offers with the quantity/price and stock information required for booking.
- Individual Purchase and Group Buying through the same Offer, Booking, Order, and fulfillment model. Individual Purchase has one Customer-owned Order; Group Buying has one shared Order that identifies all participating members, not one Order per member.
- Multiple Seats/units per Customer and stock reservation on booking, consistent with the existing specification.
- Seller Group Confirmation of active bookings independent of payment status. The existing rule that Minimum Seats is a target, not a required confirmation threshold, is retained.
- Customer selection of Agent 2 for pickup, subject to the existing coverage/availability rules. Exact assignment authority and change handling remain **PENDING DECISION**.
- Seller-to-Agent 1 handover recording; Agent 1 collection of products for multiple Orders and transport in Agent 1's personal vehicle; Agent 2 receipt and pickup management.
- Separate Product Price, Platform Charge, and Delivery Charge components. Their payer(s), allocation/distribution, calculation, and component-specific collection timing are **PENDING DECISION**; do not combine them into one charge.
- Cash payment at pickup and basic cash-payment recording. Do not infer which party pays each charge component from older charge assignments. Existing requirement to record/verify applicable payment before product handover is retained, subject to the pending charge/payer rules.
- Cash handoff from Agent 2 through the vehicle driver to Agent 1. This does not establish a Seller payout process.
- One required Order receipt per Order. An Individual Order receipt identifies its Customer and includes product name, Product Price, and other relevant Order details. One combined Group Order receipt identifies all participating members and includes product name, Product Price, and other relevant Order details.
- Basic operational exception handling already confirmed in the business documents: record a Seller handover shortage against the affected Order with actual quantity and evidence; escalate it to Admin and hold that Order for a decision; do not automatically stop unaffected Orders in the same Shipment. Record the Admin decision/actions.
- If a Seller cannot fulfill after Seller Group Confirmation, escalate the affected Offer/Order to Admin. Admin decides whether to hold, cancel, or take another appropriate operational action; unaffected Orders continue and the decision/actions are audited. No automatic Refund is introduced.
- Retain the existing Offer Closing Date expiry behavior and stock release, plus overdue-pickup reminders/escalation to Admin without automatic cancellation, unless the Owner changes those rules.
- Order ID and OTP pickup verification as retained from the current Pilot V1 documents. No OTP expiry, attempt, resend, or security policy is invented here.
- Basic operational records sufficient to trace which Seller, Agents, Customer Order, and Shipment participated in the flow.

### Existing or supporting features needing owner confirmation

- **Seller ratings/reviews:** The existing specification includes Seller reviews in Pilot V1, while the latest direction specifically excludes Agent ratings/reviews. Seller reviews are not required for the core transaction path. Decide whether to retain them in the pilot or defer them; do not confuse them with Agent ratings.
- **Pickup-ready notifications and reminders:** The existing workflow includes them, but the latest direction does not specify channels/providers. A minimal operational notification may be retained; provider, templates, retries, and exact reminder behavior remain **PENDING DECISION**.
- **Receipt implementation details:** The Order receipt and its required contents are confirmed above. Whether it is digital or printed, how it is delivered, and whether an immutable receipt snapshot must be persisted rather than generated from Order data are **PENDING DECISION**. The older requirement for a separate Seller Digital Receipt is not confirmed by the new receipt decision.

### Technical baseline retained

The existing approved project direction remains Next.js, Express.js with TypeScript, PostgreSQL, Prisma ORM 7, pnpm, and a modular monolith. This business baseline does not change that stack or authorize schema work. It recommends avoiding separate services or new infrastructure for the explicitly excluded features.

## 3. Out-of-Scope Features and Complexity

The following are explicitly out of scope for Pilot V1 under the latest direction:

- Online payment integration or provider-verification workflow.
- Refund management or refund processing.
- Reseller functionality.
- Home delivery.
- A separate Delivery Partner role.
- Marketplace AI features.
- Agent ratings and reviews.
- Advanced financial settlement systems.

The existing documents also place Customer Product Requests, perishable-product handling, Seat Transfer, and the React Native application outside the current Pilot V1 scope. These exclusions remain consistent with the MVP direction.

### Candidate technical complexity to defer

The existing 39-table physical proposal is a broad candidate model, not an MVP requirement. The following elements should not be carried into the minimum schema unless a confirmed workflow requires them:

- A stock-movement ledger with a full movement taxonomy and reconciliation framework. Stock reservation remains required; a simpler atomic booking/Offer balance approach is a candidate, subject to concurrency validation.
- A general-purpose payment/charge/allocation system, charge-configuration engine, cross-charge allocations, partial-payment handling, or payment reconciliation subsystem. The minimal design must still keep Product Price, Platform Charge, and Delivery Charge as distinct components.
- Separate refund and advanced seller-settlement tables/workflows.
- Complex actual-transport-cost allocation and financial reconciliation. Agent 1's use of a personal vehicle is confirmed, but no transport-cost or Delivery Charge formula/allocation is approved.
- Generic polymorphic media, Admin-action, and audit frameworks when a small set of typed operational records can meet the confirmed need.
- A separate receipt-to-payment mapping model before the receipt/payment relationship is decided. The confirmed business rule is one Order receipt per Order, including one combined receipt for a Group Order.
- Separate OTP-attempt history and policy enforcement beyond the retained Order ID/OTP pickup step.
- Separate Agent Collection Point, availability-calendar, and coverage-history tables if one fixed point and simple pilot operations can be represented in the Agent profile. More detail may be added when operational requirements are approved.

Deferring these structures is a technical recommendation. It does not remove a confirmed business rule or decide a pending policy.

## 4. Proposed Minimum Database Entity Set

The following are **logical entity groups** needed to discuss an MVP schema. They are not approved Prisma models, table names, fields, cardinalities, or migration instructions. Some groups can be combined; only split them into separate tables when a confirmed workflow or integrity requirement needs it.

| Entity group | Status | Minimum purpose and relationship | Simplification / unresolved points |
|---|---|---|---|
| **Participant identity and profiles** | **PROPOSED** | Represent Customer, Seller, Agent, and Admin actors and link actions to an actor. | Whether accounts can hold multiple roles and whether profiles are separate remain **PENDING DECISION**. Avoid designing a broad role framework before that decision. |
| **Agent and fixed Collection Point** | **CONFIRMED concept / PROPOSED representation** | Identify Agent 1 near the Seller, Agent 2 in the Customers' area, and Agent 2's operational pickup point. Agent 1 collects and transports products in a personal vehicle; Agent 2 receives them and manages pickup. | Candidate to keep Agent 2's fixed point address on the Agent record rather than a separate one-to-one point table. The confirmed movement uses separate Agent 1 and Agent 2 operational participants. Vehicle/driver identity and any separate driver account remain **PENDING DECISION**. |
| **Product Offer** | **CONFIRMED concept / PROPOSED table** | Seller-owned offer containing the information necessary for Customers to book product quantity/Seats and for fulfillment to identify the Seller and Agent 1. | Product taxonomy, offer editing/versioning, and final stock/quantity validation remain pending. A shared product catalog is not required by the confirmed flow. |
| **Seat Booking / stock reservation** | **CONFIRMED behavior / PROPOSED table** | Connect Customer and Offer, record booked Seat/quantity, and support stock reservation and cancellation/expiry. | One row per Seat versus a booking with a count remains **PENDING DECISION**. A full stock ledger is not a business requirement; reserve/release must still be atomic and concurrency-safe. |
| **Seller Group Confirmation** | **CONFIRMED behavior / PROPOSED minimal representation** | Record that the Seller confirmed an Offer and identify which active bookings proceed. Payment is not a confirmation condition. | Candidate to record confirmation on the Offer and update included Booking state in one transaction. A separate confirmation event and immutable booking snapshot are only needed if the Owner approves that history requirement. Confirmation cardinality and snapshot key remain pending. |
| **Customer Order and Order members** | **CONFIRMED structure / PROPOSED table(s)** | Individual Purchase: one Customer creates one Order under that Customer's identity. Group Buying: all participating members collectively create one shared Order, which retains every member's identity; do not create one Order per member. | An Order-member association is a candidate representation for Group Buying. Exact Order creation timing, membership lock point, and whether an Order can contain multiple Offers remain **PENDING DECISION**. |
| **Shipment** | **CONFIRMED concept / PROPOSED table** | Represent Agent 1's dispatch to Agent 2 and identify both Agent functions, Offer, and the Orders being transported. | Existing grouping is Offer + Agent 2. Lost/partial/reshipment behavior and whether an Order can span Shipments remain pending. |
| **Shipment-to-Order allocation** | **CONFIRMED need for per-Order identity / PROPOSED association** | Identify each Customer Order and its product quantity within a shared Shipment. | Keep only the mapping needed for the one-Offer/Agent-2 pilot flow; split/merge and partial-allocation rules remain pending. |
| **Seller handover / Agent receipt records** | **CONFIRMED events / PROPOSED minimal record(s)** | Record Seller-to-Agent 1 handover and Agent 2 receipt, including relevant quantities, time, condition, and issue evidence. | Could be a small set of typed records or a simpler fulfillment-event model. Keep actual shortage quantity linked to the affected Customer Order. Event multiplicity/corrections remain pending. |
| **Charge components** | **CONFIRMED components / PROPOSED representation** | Keep Product Price, Platform Charge, and Delivery Charge as separate components; never merge them into one charge. | Payer(s), allocation/distribution, calculation, amount basis, and collection timing for each component are **PENDING DECISION**. Do not copy older charge-payer assignments into the MVP as settled rules. |
| **Cash payment and handoff records** | **CONFIRMED cash movement / PROPOSED simple record(s)** | Record applicable cash payments, then preserve the confirmed cash movement from Agent 2 through the vehicle driver to Agent 1. | Payment-to-component attribution, whether cash is recorded per component or grouped, transfer amount/frequency, evidence, custody/reconciliation, and whether the driver needs an account are **PENDING DECISION**. Seller payout is not specified. |
| **Order receipt** | **CONFIRMED receipt / PROPOSED output or record** | Provide one receipt per Order. An Individual receipt contains the Customer identity, product name, Product Price, and relevant Order details. One combined Group receipt contains all participating member identities, product name, Product Price, and relevant Order details. | Digital/printed format, delivery method, immutable snapshot/persistence, and any Seller receipt are **PENDING DECISION**. Do not create a separate receipt per Group member. |
| **Pickup verification** | **CONFIRMED existing Order ID/OTP flow / PROPOSED minimal representation** | Record that the Customer's Order ID/OTP pickup check was completed. | A single Order verification record or fields on the Order may suffice. Do not add OTP attempt/expiry rules without approval; never store the submitted OTP in plaintext. |
| **Order issue and evidence** | **CONFIRMED issue handling / PROPOSED combined case** | Record Seller shortage, receiving issue, or Customer-reported issue against the affected Order with supporting evidence and Admin review outcome. | A single typed Order-issue concept could replace separate issue/dispute tables for the MVP, but issue types, multiplicity, and resolution lifecycle remain pending. Evidence storage may be a simple related attachment reference rather than a general polymorphic media platform. |
| **Admin decision/audit record** | **CONFIRMED for Seller-failure and shortage decisions / PROPOSED minimal log** | Preserve the Admin decision and related operational actions for the affected Offer/Order. | A minimal append-oriented event record may replace separate generic Admin-action and audit frameworks initially. Broader audit scope, correction, access, and retention remain pending. |

### Candidate minimal physical decomposition

As a starting point for a later approved Prisma design, the logical groups could map to approximately:

- `accounts` plus only the participant profile/role structures the Owner approves;
- `product_offers`, `seat_bookings`, `customer_orders`, and an Order-member association for Group Buying;
- `shipments` and `shipment_order_allocations`;
- a minimal Seller handover record and Order-level receiving fields/record;
- distinct Product Price, Platform Charge, and Delivery Charge components, without deciding payer/allocation;
- basic cash-payment and Agent 2 → vehicle driver → Agent 1 handoff records;
- one Order receipt output/record per Order, with the combined Group member identities on Group receipts;
- pickup verification data if OTP remains required;
- a typed Order issue/evidence record and a minimal audit event record.

This is intentionally smaller than the 39-table proposal. It does **not** pre-approve whether each bullet is one table or several. In particular, do not implement `charges`, `payment_allocations`, `refunds`, `seller_settlements`, `charge_configurations`, or a generic stock ledger as part of this minimum without a further decision.

## 5. Remaining Essential Business Decisions

These are decisions that affect an MVP schema or operational behavior. No answer is inferred in this baseline.

| Pending decision | Why it matters / affected entities |
|---|---|
| Who pays each of the separate Product Price, Platform Charge, and Delivery Charge components, and how is each component allocated/distributed? | Component separation is confirmed; payer(s), allocation, calculation, amount basis, and component-specific collection timing are not. |
| How are payments attributed to the separate charge components and recorded if cash is collected or transferred together? | Affects charge/payment relationships without authorizing a payment-allocation or reconciliation system. |
| Does the old Seller Platform Charge at Seller-to-Agent 1 handover remain applicable, and if so, how does it relate to the confirmed generic Platform Charge? | The new decision confirms a Platform Charge component but assigns no payer or distribution; it does not confirm the older Seller-specific charge rule. |
| What cash amount(s) does Agent 2 pass through the vehicle driver to Agent 1, and what are the transfer timing, evidence, and reconciliation procedures? | The direction of movement is confirmed; transfer operations and cash custody details remain undecided. |
| Must the vehicle driver have a marketplace account or be recorded as an identified actor? | The cash path names a vehicle driver, but does not define the driver's identity, status, or system access. |
| How does Agent 1 ultimately pay Seller proceeds, and when? | The Agent 2 → driver → Agent 1 movement is confirmed, but final Seller payout is explicitly **PENDING DECISION**. |
| What receipt format/delivery method is required, and must the issued receipt be persisted as an immutable snapshot? | One receipt per Order and its required contents are confirmed; delivery, persistence, and historical snapshot behavior are not. Whether a Seller receipt is required is also undecided. |
| When is an Order formalized from Seat Bookings, and may an Order combine bookings or contain multiple Offers? | Individual and Group Order membership structures are confirmed, but exact creation timing and cross-Offer composition are not. |
| At what point is Group Order membership finalized, and how are member changes handled before that point? | The one shared Order must retain all participating identities; membership cutoff and change handling affect the member association and receipt. |
| What is the persisted Seat unit: one row per Seat or one Booking row with a Seat count? | Determines booking keys, stock reservation quantities, and confirmation membership. |
| Where is the authoritative Agent 2 assignment stored, and how can it change before/after confirmation? | Existing candidate design stores it at both Booking and Order level; avoid two unsynchronized authorities. |
| Does confirmation update the Offer/Booking records only, or is an immutable confirmation event/snapshot required? | Controls whether a separate confirmation table/join is necessary; payment must not be a qualification condition. |
| How should lost, partial, or replacement Shipment cases work? | The existing unique Offer + Agent 2 Shipment grouping may need a reviewed exception model. |
| What are the exact Order/Booking/Shipment/handover/receiving statuses and transitions? | Avoids invented enums and contradictory state changes. |
| For a short Seller handover, how is expected quantity determined, how many reports may exist, and what actions can release the held Order? | Keeps shortage records accurate while preserving confirmed Admin review and unaffected-Order continuity. |
| Is Order ID + OTP still required, and what minimal verification outcome must be stored? | Existing documents confirm OTP, but policy details and the latest simplified requirements should be aligned. |
| Are pickup notifications and Seller reviews still required for the pilot? | Existing documents include these; the new direction does not explicitly retain or remove them (except Agent ratings, which are excluded). |
| What audit events beyond Seller failure and handover shortage are mandatory? | Required for designing a minimal audit record without building an over-broad audit framework. |

### Decisions that can remain outside the MVP schema

- Refund eligibility, amount, processing, and status: refund management is explicitly out of scope.
- Online payment providers, verification, callbacks, and payment allocations: online payment is explicitly out of scope.
- Advanced Seller settlement calculations, reconciliation, payout automation, and provider integrations: explicitly out of scope. The actual Seller payout procedure remains **PENDING DECISION**.
- Delivery Charge calculation, actual transport cost allocation, tax/withholding, and charge distribution: the charge component is confirmed, but its formulas and allocation rules remain **PENDING DECISION**.

## 6. Conflicts and Outdated Planning Requirements

1. **Old readiness finding is outdated:** `FINAL_DESIGN_READINESS_REPORT.md` FDR-02 says Cash-Booked Seat confirmation eligibility is unresolved. The later Business Specification, Workflows, and State Transitions confirm that payment does not gate Seller Group Confirmation. Do not carry the old finding into the MVP as a payment eligibility rule.
2. **Charge terminology and payer assignments conflict:** Older workflows name Product Price, Customer Platform Charge, Delivery Charge, and a separate Seller Platform Charge, and assign particular payers and collection points. The new decision confirms three distinct components—Product Price, Platform Charge, Delivery Charge—but expressly does not assign payers or distribution. Do not treat older payer/allocation rules or the Seller-specific charge as approved MVP rules; their applicability and relationships are **PENDING DECISION**.
3. **Cash route was previously unresolved:** Older design documents leave cash custody/fund flow among Agent points, transport, platform, and Seller unresolved. The new cash route Agent 2 → vehicle driver → Agent 1 supersedes that uncertainty only for this leg. Transfer amounts, timing, evidence, custody/reconciliation, driver identity, and final Seller payout remain **PENDING DECISION**.
4. **Group Order structure conflicts with the earlier schema proposal:** `PHYSICAL_DATABASE_DESIGN.md` proposes `customer_orders.customer_account_id`, while `DATABASE_DESIGN.md` leaves Order-to-Seat composition unresolved. These proposals do not by themselves model the confirmed single shared Group Order with all member identities. The MVP proposal now requires an Order-member association or equivalent, and must not create one Order per Group member. Original documents remain unchanged.
5. **Receipt requirements are now more specific than the old proposal:** Older documents require Digital Receipts, but leave customer receipt contents and receipt/payment cardinality unresolved; the physical proposal ties a receipt to a payment transaction. The new decision requires one receipt per Order, with a combined receipt for Group members. Format, persistence/snapshot, Seller receipt requirements, and receipt-to-payment mapping still need decisions; do not constrain receipt cardinality to one payment without approval.
6. **Agent transport responsibility is more specific:** Older documents say the Collection Agent arranges local transport and do not specify the Agent 1 personal vehicle or the Agent 2 → driver → Agent 1 cash route. The new operational flow confirms Agent 1 collects multiple Orders and transports them in a personal vehicle to Agent 2. A separate Delivery Partner remains out of scope; driver account/status and transport-cost treatment are not defined.
7. **Advanced settlement proposal exceeds the new scope:** The physical proposal's `seller_settlements` and associated payout/reconciliation structure is not part of the MVP direction. Keep advanced settlement infrastructure out of the MVP. The route of cash to Agent 1 does not define how or when a Seller is paid.
8. **Future Refund structures exceed the new scope:** The physical proposal's `refunds` table and historic refund-policy wording are not a Pilot V1 refund feature. Do not implement them. Preserve the old statements in their source documents until authorized to revise them.
9. **Overbuilt financial/operational schema remains optional:** `charge_configurations`, payment allocation/reconciliation infrastructure, stock ledgers/projections, multiple receiving-event layers, generic media links, pickup-attempt history, and broad Admin/audit frameworks may exceed MVP needs. Preserve confirmed distinct charges, cash movement, Order identity, required receipts, stock reservation, issue evidence, and Admin audit; select only the minimum storage structure after pending rules are decided.
10. **Architecture approval wording still conflicts:** `ARCHITECTURE_DESIGN.md` labels the architecture approved for database design, but `BUSINESS_SPECIFICATION.md` Section 18 still marks Architecture Approval pending. This baseline does not resolve that governance conflict or authorize implementation.
11. **Seller reviews remain unresolved for the simplified pilot:** Seller reviews are in the old Pilot V1 scope and are not among the new explicit exclusions. They are not required for the core transaction flow; owner approval is needed before deferring them.

## 7. Documents Created or Modified

- **Updated:** This proposed baseline, `PILOT_V1_MVP_BUSINESS_BASELINE.md`.
- **Other documents modified:** None. In particular, `BUSINESS_SPECIFICATION.md` and the other original planning documents remain unchanged.
- No Prisma models, SQL files, migrations, or application business logic were created or modified.

## 8. Approval Boundary

This document proposes a simplified MVP business baseline and logical entity set for review only. It does not approve pending business rules, amend historical decisions, or authorize schema implementation. Resolve the essential decisions above and approve the baseline before the Prisma schema phase begins.
