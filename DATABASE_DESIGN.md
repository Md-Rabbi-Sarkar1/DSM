# Pilot V1 Database Design Proposal

**Status:** Planning proposal only; not a schema or implementation authorization.
**Sources:** [BUSINESS_SPECIFICATION.md](./BUSINESS_SPECIFICATION.md), [BUSINESS_WORKFLOWS.md](./BUSINESS_WORKFLOWS.md), [STATE_TRANSITIONS.md](./STATE_TRANSITIONS.md), [ROLE_PERMISSION_MATRIX.md](./ROLE_PERMISSION_MATRIX.md), and [ARCHITECTURE_DESIGN.md](./ARCHITECTURE_DESIGN.md).

This document proposes conceptual business entities and relationships for review. Entity labels are not approved table names. No fields, status enums, SQL, ORM models, migrations, or implementation details are defined. A relationship marked `PENDING DECISION` must not be encoded as a finalized constraint until approved.

## 1. Database Design Principles and Scope

### Design principles

1. **PostgreSQL is the selected database technology.** The application architecture is a Node.js modular monolith accessed by the Next.js web frontend through an API. A future React Native client is outside Pilot V1.
2. **Model the approved business flow:** Direct Seller/Supplier → Collection Agent → local transport → Destination Agent → Customer pickup.
3. **Preserve the shared purchase model:** Individual Purchase and Group Buying use the same Offer/Seat/Order/payment/fulfillment model. Do not model them as separate fulfillment or shipment types.
4. **Preserve Customer Order identity:** A Shipment can group Customer Orders, but each Customer Order and its product allocation must remain separately identifiable.
5. **Keep one Agent role.** Collection and Destination describe Agent functions, not separate account roles or separate Delivery Partner identities.
6. **Keep financial concepts distinguishable.** Product Price, Customer Platform Charge, Delivery Charge, Seller Platform Charge, payments, refunds, and Seller settlement have different business rules. Their exact record boundaries and cardinalities remain subject to review.
7. **Do not infer a shared Product Catalog.** The confirmed Offer includes the product information required for sale. A separate reusable Product entity is not established.
8. **Do not infer a specific status vocabulary.** Source status terms describe business outcomes but are not a complete set of approved database values.
9. **Keep unresolved rules visible.** In particular, do not resolve the purpose of the retained Payment Deadline, refund eligibility details, Order creation timing, or other `PENDING DECISION` items through schema design.

### Scope

The proposal covers conceptual records needed to discuss:

- Customer, Seller, Agent, and Admin participation.
- Seller registration/approval and Product Offers.
- Seat bookings, stock reservation, individual and group purchases, and Customer Orders.
- Customer and Seller charges, payment records, receipts, refunds, and settlements.
- Agent collection, Shipment grouping, Destination Agent receiving, and Customer pickup.
- Operational issues, Customer Disputes, evidence, and Seller reviews.

It does **not** cover Pilot V1 implementation, database schemas, field definitions, data types, status enums, indexes, migrations, APIs, physical deployment, or a full audit/accounting design.

Pilot V1 excludes Resellers, Seat Transfer, a separate Delivery Partner role, home delivery, and AI features inside the marketplace. Customer Product Requests are a future increment, not a Pilot V1 entity in this proposal.

## 2. Main Business Entities and Purposes

These are **conceptual entity candidates**, not finalized tables. Supporting details should be selected only after the pending questions below are resolved.

| Conceptual entity | Purpose and established information | Unresolved design points |
|---|---|---|
| **Account / Identity** | Represents an authenticated platform participant. Customer registration uses mobile OTP; Seller registration uses mobile number and required verification information. | Whether one account may have multiple roles; Agent and Admin authentication/onboarding; session and identity model. |
| **Customer participation/profile** | Represents a Customer who browses, books Seats, selects a Destination Agent, maintains contact/location details, tracks Orders/Shipments, and collects products. Customer NID is not mandatory. | Whether Customer is a distinct profile under a shared Account; which location/contact details are retained on each Order versus read from the current profile. |
| **Seller registration / Seller profile** | Represents a Direct Seller/Supplier, which is one role. Seller NID, mobile number, and business information are required; Admin approval is required before publishing/selling. | Registration status history, verification detail, resubmission, rejection, and suspension behavior. |
| **Agent** | Represents one platform Agent who can perform Collection and Destination functions. Agent manages product handovers/receipts, local transport arrangements, cash records, pickup and reminders. | Agent appointment/verification details, role assignment/security, and how function-level access is represented. Do not create two Agent roles. |
| **Collection Point / Agent availability and coverage** | Represents an Agent's fixed Collection Point and operational availability/coverage needed for Destination Agent selection and Admin management. | Exact geographic hierarchy, whether a Collection Point is exclusive to one Agent, hours/calendar representation, availability history, and coverage encoding. |
| **Product Offer** | Represents the Seller's offer and includes Product Type, product description/image, unit, quantity and price per Seat, minimum/maximum Seats, deadlines, handover time, available stock, and selected Collection Agent. Product Type and Quantity are the confirmed basis for allocating actual transport cost. | Exact Product Type taxonomy and actual transport cost allocation formula are `PENDING DECISION`; also whether product data is reused across Offers, edit/version rules after booking, status/publication transitions, and exact stock validation. |
| **Seat / Seat Booking or reservation** | Represents one or more Seats booked by a Customer under an Offer. Booking reserves corresponding stock immediately. A Customer may book multiple Seats. Individual and group purchases share this model. Payment is not required at booking; Product Price and Customer Platform Charge are paid in cash at pickup, and Delivery Charge may be paid in cash during transport or at pickup. | Whether the persisted unit is one row per Seat, a multi-Seat booking with quantity, or another representation; purpose/effect of Payment Deadline; Seat-to-Order mapping. |
| **Seller Group Confirmation** | Represents the Seller's action that stops new booking and confirms active Seat Bookings for fulfillment regardless of payment status. Minimum Seats is not a mandatory confirmation threshold. | Whether confirmation is an Offer event or a separate record; exact Order creation and active-booking snapshot representation. Payment status is not a confirmation condition. |
| **Customer Order** | Represents an individually identifiable Customer purchase and its progress through collection, Shipment, receiving, pickup, and completion. Settlement eligibility is determined per Customer Order. | Exact Order creation trigger, Order-to-Seat cardinality, whether an Order can cover multiple Offers, and full Order lifecycle. |
| **Order-to-Seat / Order allocation** | Conceptual association to preserve which booked Seats and product quantities belong to each Customer Order and to identify each Customer's allocation in a shared Shipment. | Whether this is a distinct persisted association and whether one Seat or Order can be split/combined. |
| **Charge / financial obligation** | Represents a charge due under a purchase or Seller handover: Product Price, Customer Platform Charge, separately tracked Delivery Charge, or separately collected Seller Platform Charge. | Which obligation attaches to a Seat, booking, Offer, Order, or handover; fixed charge amounts; applicable configuration version; and refund eligibility by case. |
| **Payment record / transaction** | Represents cash payment events and their Agent recording/verification path. Product Price and Customer Platform Charge are paid together at pickup; Delivery Charge may be paid during transport or at pickup; Seller Platform Charge is paid in cash at Seller handover. This is conceptually distinct from the amount due. | Whether one cash payment covers multiple charges, whether a charge can be paid in parts, status lifecycle, and reconciliation. Online Payment is excluded from Pilot V1 and is not designed here. |
| **Digital receipt** | Represents or supports evidence of a recorded payment. Seller's receipt includes amount, payment method, transaction ID if applicable, date/time, and related Offer/Order ID. Customer cash payment also results in a Digital Receipt. | Whether receipts are persisted records or generated views; Customer receipt contents; receipt/payment cardinality and correction rules. |
| **Shipment** | Represents local transport from Collection Agent to Destination Agent. The confirmed grouping is one Shipment per Product Offer + Destination Agent; Individual versus Group Buying does not create separate Shipments. | Lost Shipment, Partial Fulfillment, and Reshipment handling are each `PENDING DECISION`; also the complete Shipment lifecycle, dispatch/arrival deadlines, partial receipt handling, and exception representation. |
| **Shipment-to-Order allocation** | Conceptual association identifying each Customer Order and its product allocation within a Shipment. This preserves per-Customer visibility when a Shipment is shared. | Whether an Order can map to more than one Shipment or be partly allocated across Shipments; exact allocation granularity. |
| **Handover / receiving record** | Represents evidence captured at Seller-to-Collection-Agent handover and Destination Agent receipt: quantity, visible condition, packaging, photos, date/time, and issues. A Seller handover shortage is recorded against the affected Customer Order with its actual received quantity and supporting evidence. | Whether these are separate record types or one event model; cardinality to Offer, Shipment, Order, and Agent; correction/append rules; exact quantity-to-Order mapping. |
| **Operational issue report** | Represents shortage, visible damage, delay, or other issue reported by an Agent and reviewed by Admin. A Seller handover shortage report links the affected Customer Order and handover, records actual received quantity and evidence, and is escalated to Admin; the affected Order remains on hold until Admin decides. | Issue categories, status lifecycle, links to affected Offer/Order/Shipment, and resolution history. The number of reports per handover/Order remains `PENDING DECISION`. |
| **Customer Dispute** | Represents a Customer's pre-OTP complaint for an affected Customer Order, with description/evidence; Admin reviews and decides a remedy. One affected Order need not block other Orders in the same Shipment. | Dispute status, evidence/cardinality, relationship to operational issue reports, review/appeal lifecycle, and resolution rules. |
| **Cancellation request / decision** | Represents escalation to Admin when Seller cannot fulfill after Seller Group Confirmation; Seller cannot independently cancel. Admin decides whether to hold or cancel the affected Offer/Order, or take another appropriate operational action. The decision and related operational actions are recorded in the audit trail. A problem affecting one Customer Order does not automatically stop or cancel other unaffected Orders in the same Shipment. | Whether request and decision are separate records; exact status names/transitions and detailed lifecycle handling. Any Refund requirement follows the future Refund Policy; eligibility, amount, and processing remain `PENDING DECISION`. |
| **Refund** | Future design concept for a refund obligation/execution if an approved future policy requires it. | Refund processing is not part of the confirmed Pilot V1 flow. Eligibility by case, charge components, method, timing, partial refunds, and relationship to payments/Orders remain `PENDING DECISION`. |
| **Seller settlement** | Represents settlement eligibility and payout per individual Customer Order after Customer receipt and Order completion. | Calculation, deductions, payout timing/provider workflow, reconciliation, and whether a settlement can have multiple attempts or adjustments. |
| **Platform charge / Delivery Charge configuration** | Represents Admin-defined platform charge values, Delivery Charge estimation rules, and maximum charge limits. The source says estimated transport cost depends on Product Type and Quantity; actual transport cost allocation also uses Product Type and Quantity as its confirmed basis. These are separate calculations. | Amounts, effective dates/version history, tax/withholding, Delivery Charge estimation methodology/configuration, actual transport allocation formula, and how a calculated charge is frozen for a purchase. |
| **Seller review** | Represents a Customer's 1–5 star Seller review after receiving a product. Customers do not review Agents. | Whether review is per Seller, Offer, or another subject; eligibility window, moderation, and cardinality. |
| **Media/evidence reference** | Conceptual reference to Product Offer images and Agent/Shipment/Dispute photos. | Whether media metadata is stored in PostgreSQL, storage provider, access control, retention, and deletion policy. |
| **Admin / operational action** | Admin approves Sellers, manages Agent operations/configuration, reviews issues/Disputes, and decides penalties and exceptions. For Seller inability to fulfill after confirmation or a Seller handover shortage, the decision and related operational actions must be recorded in the audit trail. Refund decisions are future scope. | Admin identity/permission model and the audit/action model beyond the confirmed Seller-failure/shortage decision-and-action audit requirement are `PENDING DECISION`. |

These concepts may be represented as attributes, relationships, events, or separate records depending on later design decisions. Their inclusion here does not require one database entity or table per concept.

### Product Catalog boundary

The approved sources establish Product Offer information, not a shared product catalog. The initial proposal is to treat product description as part of the Offer concept. A reusable Product Catalog, catalog category hierarchy, or product-to-offer cardinality is `PENDING DECISION` and must not be assumed.

## 3. Conceptual Entity Relationship Diagram (ERD)

The diagram is conceptual only. It is not a table design. Solid relationships show business relationships established by the sources. Dashed relationships mark a mapping or cardinality that needs approval. Labels such as Customer, Seller, and Agent are participant roles/functions, not a decision to implement separate authentication identities.

```mermaid
flowchart LR
    ACCOUNT[Account / Identity<br/>conceptual boundary]
    CUSTOMER[Customer participation]
    SELLER[Seller registration / profile]
    AGENT[Agent<br/>one role; Collection + Destination functions]
    ADMIN[Admin / platform operations]
    POINT[Fixed Collection Point]
    OFFER[Product Offer<br/>Product Type, product details and Seat terms]
    SEAT[Seat booking / reservation<br/>one or more Seats]
    ORDER[Customer Order<br/>individually identifiable]
    ORDERSEAT[Order-to-Seat allocation<br/>conceptual association]
    CONFIRM[Seller Group Confirmation<br/>event / concept]
    DEST[Destination Agent selection<br/>booking/order context]
    SHIPMENT[Shipment<br/>Offer + Destination Agent grouping]
    SHIPORDER[Shipment-to-Order allocation<br/>preserves Customer allocation]
    CHARGE[Charge / financial obligation]
    PAYMENT[Payment record / transaction]
    RECEIPT[Digital receipt]
    HANDOVER[Handover / receiving records]
    ISSUE[Operational issue report]
    DISPUTE[Customer Dispute]
    CANCEL[Cancellation Request / Admin Decision<br/>concepts]
    REFUND[Refund]
    SETTLEMENT[Seller settlement per Customer Order]
    CONFIG[Platform charge and Delivery Charge configuration]
    REVIEW[Seller review]
    OPACTION[Admin operational action<br/>Seller-failure decision and action audit confirmed]
    MEDIA[Media / evidence reference]

    ACCOUNT -. "role/profile cardinality PENDING DECISION" .-> CUSTOMER
    ACCOUNT -. "role/profile cardinality PENDING DECISION" .-> SELLER
    ACCOUNT -. "role/profile cardinality PENDING DECISION" .-> AGENT
    ACCOUNT -. "role/profile cardinality PENDING DECISION" .-> ADMIN

    SELLER -->|creates many Offers after approval| OFFER
    OFFER -->|selects one Collection Agent| AGENT
    AGENT -->|has fixed point; exclusivity details pending| POINT
    OFFER -->|has Seat bookings| SEAT
    CUSTOMER -->|books one or more Seats| SEAT
    CUSTOMER -->|places Customer Orders| ORDER
    SELLER -->|confirms Group under an Offer| CONFIRM
    OFFER -->|confirmation applies to its Offer / Seats| CONFIRM
    CONFIRM -. "Active bookings included regardless of payment status" .-> SEAT
    SEAT -. "Order creation / mapping PENDING DECISION" .-> ORDERSEAT
    ORDER -. "linked through allocation; cardinality PENDING DECISION" .-> ORDERSEAT
    ORDER -->|Destination Agent chosen in booking/order context| DEST
    DEST -->|references one selected Agent for the relevant context| AGENT

    OFFER -->|one Shipment for this Offer + Destination Agent grouping| SHIPMENT
    SHIPMENT -->|one Destination Agent| AGENT
    SHIPMENT -->|contains related Customer Orders| SHIPORDER
    ORDER -->|identified individually within Shipment| SHIPORDER
    SHIPMENT -. "created/sent by Collection Agent function" .-> AGENT

    SEAT -. "charge association PENDING DECISION" .-> CHARGE
    ORDER -. "charge association PENDING DECISION" .-> CHARGE
    OFFER -. "Seller Platform Charge / Offer association" .-> CHARGE
    CHARGE -. "payment matching/cardinality PENDING DECISION" .-> PAYMENT
    PAYMENT -. "receipt persistence/cardinality PENDING DECISION" .-> RECEIPT
    ORDER -. "refund linkage and cardinality PENDING DECISION" .-> REFUND
    PAYMENT -. "refund-to-payment linkage PENDING DECISION" .-> REFUND
    CHARGE -. "refund-to-charge linkage PENDING DECISION" .-> REFUND
    ORDER -->|settlement eligibility per Customer Order| SETTLEMENT
    SELLER -->|beneficiary of settlement| SETTLEMENT

    OFFER -->|Seller handover evidence| HANDOVER
    SHIPMENT -->|Destination receiving evidence| HANDOVER
    AGENT -->|records handover/receiving| HANDOVER
    HANDOVER -->|shortage report references handover and actual Order quantity| ISSUE
    ORDER -->|affected Order for Seller handover shortage| ISSUE
    ORDER -. "affected Customer Order" .-> DISPUTE
    ISSUE -. "relationship to Dispute PENDING DECISION" .-> DISPUTE
    ADMIN -. "reviews and decides" .-> DISPUTE
    SELLER -->|submits after confirmation| CANCEL
    CANCEL -. "related Offer / Group / Order association PENDING DECISION" .-> ORDER
    ADMIN -->|reviews / decides| CANCEL
    ADMIN -->|performs operational decisions| OPACTION
    OPACTION -. "audit trail required for Seller inability-to-fulfill decision/actions" .-> CANCEL
    OPACTION -. "audit record requirement PENDING DECISION" .-> CONFIG
    OPACTION -. "audit record requirement PENDING DECISION" .-> DISPUTE
    ADMIN -. "defines / manages" .-> CONFIG
    CUSTOMER -->|may review after receiving product| REVIEW
    SELLER -->|review subject| REVIEW
    REVIEW -. "Offer/Order association PENDING DECISION" .-> OFFER
    REVIEW -. "Customer Order association PENDING DECISION" .-> ORDER
    OFFER -. "product image" .-> MEDIA
    HANDOVER -. "photos/evidence" .-> MEDIA
    SHIPMENT -. "product photos" .-> MEDIA
    DISPUTE -. "evidence" .-> MEDIA
```

### Reading the ERD

- **Offer-to-Shipment grouping is confirmed:** A Shipment is grouped by one Product Offer and one Destination Agent. Customer Orders under that same pair are grouped into that Shipment; different Destination Agents require separate Shipments.
- **Per-Order Shipment identity is confirmed:** Each Customer Order and its product allocation remain identifiable within a shared Shipment. The conceptual allocation association shown above does not decide whether an Order can span Shipments.
- **Individual and Group Buying do not create separate entities for fulfillment.** A separate “Group” entity is not established; Seller Group Confirmation may be represented as an event or another Offer-related concept, but that persistence choice is `PENDING DECISION`.
- **One Agent role only:** The same Agent concept participates in Collection and Destination functions. The diagram does not require the selected Collection Agent and Destination Agent to be different people.
- **Dotted connections are not approved foreign-key relationships.** They show questions that must be resolved before a physical schema.

## 4. Entity Relationships and Cardinalities

Cardinalities below are business-level relationships, not physical key constraints.

| Relationship | Business-level cardinality or invariant | Status / caveat |
|---|---|---|
| Seller → Product Offer | One Seller can create multiple Offers; each Offer has its creating Seller. | Established by Seller-created Offers. Seller must be Admin-approved before publishing/selling. |
| Product Offer → selected Collection Agent | Each Offer selects a Collection Agent; an Agent may be selected for multiple Offers. | Established. Whether assignments can change after bookings begin is pending. |
| Seller handover shortage → affected Customer Order | Collection Agent records actual received quantity and evidence for the affected Order, escalates it to Admin, and holds its fulfillment until Admin decides; unaffected Orders in the same Shipment continue normally. | The shortage handling rule is established. Exact expected-quantity source, Order-to-handover mapping, report multiplicity, and status/release transitions remain `PENDING DECISION`. |
| Agent → fixed Collection Point | Each Agent has a fixed Collection Point. | Established. Whether a point is exclusive to an Agent or can be reassigned over time is pending. |
| Product Offer → Seat bookings | An Offer can have multiple Seat bookings; each booking is under an Offer. | Established at the conceptual level. Whether one booking record represents one Seat or multiple Seats is pending. |
| Customer → Seat bookings | A Customer may book multiple Seats; multiple Customers may book under the same Offer. | Established. Exact storage granularity and booking-to-seat mapping are pending. |
| Seat booking → Customer Order | Customer Orders are formed from active Seat Bookings confirmed for fulfillment, regardless of payment status; exact Order creation timing and mapping are unspecified. | `PENDING DECISION`: one Order per Customer booking, one per confirmed Seat group, or another mapping. |
| Customer → Customer Order | Orders must remain individually identifiable per Customer; settlement eligibility is per individual Customer Order. | Conceptually, a Customer Order belongs to the purchasing Customer. Whether multiple bookings combine into one Order is pending. |
| Customer Order → Destination Agent | Customer selects a Destination Agent at order/booking time; changes before confirmation are allowed under coverage/availability rules, and post-confirmation changes require Admin approval. | Exact point of attachment (booking vs Order), change history, and Agent selection snapshot are pending. |
| Product Offer + Destination Agent → Shipment | One Shipment groups all Customer Orders for a given Offer going to the same Destination Agent. A different Destination Agent requires a separate Shipment. | Confirmed grouping rule. Do not split by Individual vs Group Buying. Lost Shipment, Partial Fulfillment, and Reshipment handling remain `PENDING DECISION`; do not infer exception flows. |
| Shipment → Customer Orders | One Shipment may include multiple Customer Orders; every Order and allocation remains identifiable. | Established. Whether one Order can be split across multiple Shipments is `PENDING DECISION`. |
| Shipment → Destination Agent | Shipment has one destination Agent for its Offer+Destination grouping. | Established. |
| Product Offer / Shipment → Collection Agent | Offer selects its Collection Agent; Collection Agent creates the Shipment and arranges local transport. | Offer selection and operational action are established. Whether the Shipment stores a separate agent assignment or derives it from Offer is a design choice; assignment-change rules are pending. |
| Customer Order / Seat → charge and payment records | Product Price and Customer Platform Charge are paid together in cash at pickup; Delivery Charge is tracked separately and may be paid in cash during transport or at pickup; applicable unpaid Customer-side Charges are collected before handover. Seller Platform Charge is separate and per Seat. | Amounts, transaction grouping, partial payments, and exact links are pending. The purpose/effect of Payment Deadline remains `PENDING DECISION`. |
| Customer Order → Refund | Future refund handling may relate to a Customer Order, charge, and payment. | Refund processing is future scope; Refund-to-Order and Refund-to-payment cardinality, eligibility, methods, and execution timing remain `PENDING DECISION`. |
| Customer Order → Seller settlement | Settlement eligibility is per completed Customer Order. | Established. Calculation, payout schedule, release process, and attempts/adjustments are pending. |
| Customer Order → Dispute | Customer can dispute before OTP handover; affected Orders are held and other Orders in a shared Shipment continue. | Conceptual affected Order relationship established. Whether multiple disputes can exist per Order and exact status lifecycle are pending. |
| Customer → Seller review | Customer can rate/review Seller after receiving the product; 1–5 stars. | Established at concept level. Review subject (Seller vs Offer), eligibility, moderation, and cardinality are pending. |
| Account → participant roles | Platform has Customer, Seller, Agent, and Admin participants. | Whether one identity can hold multiple roles and whether profiles are separate or unified is `PENDING DECISION`. |

## 5. Data Ownership by Application Module

Ownership is proposed at the logical modular-monolith level, consistent with [ARCHITECTURE_DESIGN.md](./ARCHITECTURE_DESIGN.md). It does not imply separate databases, schemas, or services.

| Application module | Conceptual data it owns or is authoritative for | Collaborates with |
|---|---|---|
| **Identity and participant access** | Account/Identity concept, authentication-related identity, Customer/Seller/Agent/Admin role associations where approved. | Seller approval and Agent administration. Role multiplicity and authentication details are pending. |
| **Seller approval and Agent administration** | Seller registration/approval decisions; Agent operational profile, fixed Collection Point, coverage, availability, and assignments. | Identity, Offer, Fulfillment, Admin operations. |
| **Offer and availability** | Seller Product Offers and offer terms, selected Collection Agent, offer stock/availability information. | Seat booking, Agent administration, media. |
| **Seat booking and Group Buying** | Seat booking/reservation and payment-independent Seller Group Confirmation; stock reservation/release consequences. | Offer, pickup payment, Customer Orders. Payment Deadline's effect remains pending. |
| **Order and fulfillment coordination** | Customer Order and the per-Customer allocation needed to preserve identity across shared Shipments. | Seat booking, payments, Agents/Shipments, disputes, settlement. Order creation and split/combine rules are pending. |
| **Payment and charge coordination** | Charge/financial-obligation records, cash-payment recording and Agent-workflow verification, Digital Receipt support, future Refund support, and Delivery Charge status. | Seat booking, Agent operations, and settlement. Exact record boundaries and fund reconciliation are pending. Online Payment is outside Pilot V1. |
| **Agent and Shipment operations** | Seller handover, actual received-quantity and evidence recording for a shortage by Customer Order, Shipment, Destination Agent receiving, pickup and operational issue evidence. | Offer, Order, Agent administration, disputes. Handover/receiving record shape is pending. |
| **Dispute, cancellation, and future Refund operations** | Dispute, operational issue review, Seller cancellation requests, and Admin decisions; Refund processing is retained for future scope. For Seller inability to fulfill after confirmation, Admin chooses whether to hold or cancel the affected Offer/Order or take another appropriate operational action, and the decision/actions are audited. | Orders, Shipment evidence, payments, Admin. Status names and detailed lifecycle remain pending where stated. |
| **Seller settlement operations** | Per-Order settlement eligibility and payout coordination records. | Order completion, payments, Admin operations, payout providers. |
| **Platform configuration** | Admin-defined platform charge and Delivery Charge estimation/maximum configuration. | Payment/charge coordination and Offer/checkout presentation. Versioning and exact calculation parameters are pending. |
| **Reviews** | Seller review concept and moderation, if separate module boundaries are approved. | Customer, Seller, Order/Offer. Subject and review rules are pending. |
| **Media/evidence coordination** | References to product images and operational/dispute photos; binary media may be held by an external storage provider. | Offers, handovers, Shipments, issues, Disputes. Provider and metadata persistence are pending. |

**Technical recommendation:** Each conceptual record should have one authoritative owning module, with other modules using explicit application-level interactions rather than independently changing it. The exact module boundaries and transaction ownership are `PENDING DECISION`.

## 6. Important Business Constraints the Database Must Support

These are business constraints to preserve in any future schema. Proposed enforcement mechanisms are not finalized.

### Participants and roles

- Direct Seller and Direct Supplier are the same role.
- There is one Agent role with Collection and Destination functions.
- No Reseller, Seat Transfer, or separate Delivery Partner role is part of Pilot V1.
- Seller must be approved before publishing/selling.
- Customer NID is not mandatory; Seller NID is required.
- A Customer Order and Shipment flow must not imply home delivery.
- Whether a Seller can also purchase as a Customer remains `PENDING DECISION`.

### Offers, Seats, and stock

- Offer information must be capable of representing the required product, price/quantity per Seat, minimum/maximum Seats, Offer Closing Date, Payment Deadline, handover time, available stock, and selected Collection Agent.
- Product Type is part of the Product Offer concept; Product Type and Quantity are the confirmed basis for allocating actual transport cost. The source separately says estimated transport cost depends on Product Type and Quantity, with Admin-configured estimation rules and maximum limits. Exact estimation methodology, Product Type taxonomy, and actual transport cost allocation formula are `PENDING DECISION`.
- A Customer may book multiple Seats; multiple Customers may book under one Offer.
- Booking a Seat immediately reserves its corresponding stock.
- Maximum Seats and Available Stock must be respected.
- Offer expiry and Seller Group Confirmation consequences for active Seat Bookings; the Payment Deadline's effect on bookings remains `PENDING DECISION`.
- Minimum Seats is a target, not a condition for Seller Group Confirmation.
- Offer Closing Date and Payment Deadline are distinct concepts.
- Offer editing after booking begins, exact stock validation, Seat granularity, and the purpose/effect of Payment Deadline under pickup payment are `PENDING DECISION`.

### Orders and shared Shipments

- Individual Purchase and Group Buying use the same Offer/Seat/Order/payment/fulfillment model.
- Shipment grouping is by Product Offer + Destination Agent, with one Shipment for that grouping under the confirmed Pilot V1 rule.
- Purchase mode must not split shipments.
- A shared Shipment must preserve each Customer Order and its product allocation separately.
- Destination Agent may be changed before Seller Group Confirmation under coverage/availability rules; a later change requires Admin approval.
- Order-to-Seat mapping, whether an Order may contain multiple Offers, and Order-to-Shipment split behavior are `PENDING DECISION`.

### Payments, charges, refunds, and settlement

- Product Price and Customer Platform Charge are paid together in cash at pickup; Customer Platform Charge is fixed per Seat and applies to both purchase modes. Payment is not required at Seat Booking.
- Delivery Charge is tracked separately and may be paid in cash during transport or at pickup. Any applicable unpaid Customer-side Charge must be collected, recorded, and verified before product handover.
- Customer sees an estimated Delivery Charge before purchase; the Admin-defined maximum must never be exceeded.
- Actual transport cost allocation is based on Product Type and Quantity; the exact formula and Product Type taxonomy are `PENDING DECISION`. Delivery Charge estimation is separate: the source says estimated transport cost depends on Product Type and Quantity and Admin configures estimation rules and a maximum, while the estimation methodology remains `PENDING DECISION`. The Platform bears actual-cost excess over the amount collected; a lower actual cost leaves the difference as Platform revenue.
- Seller Platform Charge is separate, fixed per Seat, and paid at Seller-to-Collection-Agent handover. Handover is not complete until payment is confirmed. Seller's Digital Receipt includes amount, payment method, transaction ID if applicable, date/time, and related Offer/Order ID.
- The responsible Agent records and verifies each cash payment according to the applicable workflow before completing the corresponding handover.
- Refund processing is a future feature. Keep refund records/policy as design-roadmap concepts; eligibility, components, linkage, methods, timing, and execution remain `PENDING DECISION`.
- Seller settlement eligibility is per completed Customer Order, not gated on every Customer in the Shipment/Group.
- Charge/payment grouping, currencies, partial payments, refund-to-payment relationships, accounting ledger, and settlement calculation are `PENDING DECISION`.

### Fulfillment and evidence

- Collection Agent records Seller handover and arranges local transport; Destination Agent records receipt and confirms each Customer Order separately.
- A problem affecting one Customer Order must not automatically block other Orders in the same Shipment.
- For a Seller handover shortage, Collection Agent records actual received quantity and supporting evidence for the affected Customer Order, escalates it to Admin, and keeps that Order on hold until Admin decides. Other unaffected Customer Orders in the same Shipment continue normally. Record the Admin decision and related operational actions in the audit trail. Do not infer automatic cancellation, replacement, refund, penalty, or financial adjustment.
- If Seller cannot fulfill after Seller Group Confirmation, escalate the affected Offer/Order situation to Admin. Admin decides whether to hold or cancel the affected Offer/Order, or take another appropriate operational action. Record the decision and related actions in the audit trail. Any Refund requirement follows the future Refund Policy; eligibility, amount, and processing remain `PENDING DECISION`.
- Customer pickup requires Order ID and OTP; Order completion requires all required payments verified. The exact ordering among inspection, outstanding Delivery Charge payment, OTP, and completion is `PENDING DECISION`.
- Customer Dispute is possible before OTP handover; disputed Order is not Completed and is held for Admin review.
- Preserve the evidence relationships needed to review Seller handover, transport/Shipment, Destination Agent receiving, and Customer Disputes.
- No system-enforced Agent storage-capacity maximum is established.
- Detailed status transitions, lost Shipment behavior, cancellation outcomes outside the confirmed Seller-failure options, media retention, and the broader audit policy are `PENDING DECISION`.

## 7. Data Integrity Considerations

This section identifies design considerations, not schema definitions or approved implementation choices.

### Referential and ownership integrity

- **Technical recommendation:** Use referential integrity for relationships that are confirmed and approved in the final data model. For example, an Offer should remain attributable to its Seller; a Customer Order to its Customer; and each Shipment to its Product Offer and Destination Agent grouping.
- Maintain a resolvable link from a Shipment to each Customer Order allocation. Do not represent a shared Shipment as replacing individual Order records.
- Keep Agent identity unified; Collection and Destination behavior should be represented as functions/contexts, not separate Delivery Partner or Agent identities.
- Define deletion/archival behavior for Sellers, Agents, Offers, Orders, Payments, Shipments, and evidence before schema design. Historical retention/deletion rules are `PENDING DECISION`.

### Stock reservation and booking integrity

- **Technical recommendation:** Seat booking and stock reservation/release should be designed as an atomic operation with concurrency protection, to prevent bookings from exceeding Available Stock or Maximum Seats.
- Ensure that each confirmed booking has a traceable Offer and Customer, while the actual unit-of-record (Seat versus multi-seat booking) remains undecided.
- Stock restoration should be traceable to the qualifying cancellation/expiry/confirmation outcome; do not infer extra release conditions.
- Exact database mechanism, locking strategy, reservation ledger/counter design, and reconciliation process are `PENDING DECISION`.

### Financial integrity

- Keep Customer Platform Charge, Seller Platform Charge, Delivery Charge, Product Price, payment records, refunds, and settlement amounts distinguishable in the conceptual model.
- Preserve the per-Seat basis for Customer and Seller Platform Charges; do not assume amount values or tax treatment.
- Keep Delivery Charge payment status separately trackable and protect the configured maximum. The formula/configuration versioning is pending.
- Pilot V1 payment records represent cash payments recorded by the responsible Agent. Online Payment is excluded and may be considered in a future phase; no provider integration or verification workflow is designed here.
- **Technical recommendation:** Avoid silently rewriting the terms associated with a past purchase if an Offer can later change. Whether to retain an Offer snapshot/version and which terms it captures is `PENDING DECISION`, because post-booking Offer edits are unresolved.
- Currency model, decimal precision, rounding, accounting ledger, payment-operation identifiers, and reconciliation are `PENDING DECISION`.

### Operational integrity

- Preserve the Product Offer + Destination Agent grouping used for Shipment identity, while keeping each Customer Order allocation separately addressable.
- Preserve timestamps/evidence for handover and receipt as described in the workflows. Exact timestamp format, timezone convention, correction policy, and evidence retention are pending.
- Ensure a Dispute, Seller handover shortage, or receiving issue can reference the affected Customer Order without making unrelated Orders in the same Shipment indistinguishable or automatically blocked. For a Seller shortage, preserve the actual received quantity and link the report to the relevant handover and Order; the expected-quantity source and exact mapping remain `PENDING DECISION`.
- Preserve the Admin decision and related operational actions for Seller inability to fulfill after confirmation in the audit trail. The audit mechanism and the wider audit scope for other actions remain `PENDING DECISION`.
- Media-provider identifiers and access/retention safeguards should be decided before finalizing evidence relationships.

## 8. Entities and Relationships Affected by `PENDING DECISION`

| Pending decision | Conceptual entities/relationships affected | Why it matters to database design |
|---|---|---|
| One identity may or may not have multiple participant roles | Account/Identity ↔ Customer, Seller, Agent, Admin | Determines whether roles are profiles, role assignments, separate accounts, or a combination. |
| Agent onboarding and verification | Agent, Account/Identity, Admin action | Verification attributes and lifecycle cannot be fixed yet. |
| Exact seller registration and approval lifecycle | Seller registration, Admin decision | Do not finalize status values, resubmission records, or history requirements. |
| Offer edits after the first Seat Booking | Product Offer ↔ Seat booking / Customer Order | Determines whether transaction-time Offer versioning/snapshots are necessary and which Offer data must be retained. |
| Product Type taxonomy and reusable product catalog/category model | Product Offer ↔ possible Product / Category concepts | Product Type is part of the Offer and its use with Quantity as the transport allocation basis is confirmed; the exact taxonomy and any shared catalog/category model are not. |
| Seat record granularity | Customer ↔ Offer ↔ Seat Booking | A booking may represent multiple Seats, but one-row-per-seat versus quantity-per-booking is not specified. |
| Purpose/effect of Payment Deadline | Offer ↔ active Seat Booking | Product Price and Customer Platform Charge are paid in cash at pickup; Delivery Charge may be paid in cash during transport or at pickup. Payment is not required for Seller Group Confirmation; the retained Payment Deadline's effect on active bookings remains `PENDING DECISION`. |
| Exact Order creation event and Seat-to-Order mapping | Seat Booking ↔ Customer Order | Determines Order cardinality, creation timing, and how purchase/payment/fulfillment attach to Seats. |
| Order composition and partial/split fulfillment | Customer Order ↔ Offers, Seats, Shipments | It is not established whether an Order can include multiple Offers or span more than one Shipment. |
| Destination Agent change and history | Booking/Order ↔ Destination Agent | Change timing is partly specified, but whether old assignments are retained and whether changing Agent changes Shipment grouping are not defined. |
| Shipment operational exceptions | Shipment ↔ Customer Order allocation ↔ Agent | Lost Shipment, Partial Fulfillment, and Reshipment handling are `PENDING DECISION`; preserve one Shipment per Product Offer + Destination Agent and do not infer exception flows. |
| Offer/Seat/Payment/Order/Shipment/Dispute/future Refund statuses | All lifecycle concepts | Only partial transitions are known; no complete status enums or histories should be finalized. |
| Payment transaction grouping and partial payment behavior | Charges ↔ Payments ↔ Seat/Order/Offer | The source states some charges are paid together and Delivery Charge separately, but not transaction and partial-payment cardinalities. |
| Cash custody, payout, and accounting flow | Payment, receipt, refund, settlement, Agent/Admin action | Reconciliation and ledger requirements are unresolved. |
| Refund eligibility and refund-to-payment mapping | Refund ↔ Customer charge/payment ↔ Seller Platform Charge | Refund components differ by case; execution methods and cardinalities are pending. |
| Delivery Charge formula/configuration | Platform configuration ↔ Customer charge ↔ Product Type/Quantity | Allocation basis is established; exact formula, values, and configuration versioning are pending. |
| Media storage and retention | Offer, handover, Shipment, issue, Dispute ↔ media | Provider, metadata location, retention, deletion, and access rules are not selected. |
| Dispute/evidence and operational issue relationship | Issue Report ↔ Dispute ↔ Order/Shipment/Offer | An Agent issue report and Customer Dispute are related concepts, but whether one record type or separate concepts is appropriate is unresolved. |
| Seller review target and moderation | Customer Review ↔ Seller/Offer/Order | Subject and eligibility/cardinality are pending. |
| Geographic/address representation | Customer location, Agent coverage, Collection Point | Geographic hierarchy is illustrative; authoritative levels, identifiers, and snapshot requirements are not defined. |
| Audit history and Admin permissions | Admin operations and sensitive record changes | Permission hierarchy, mandatory audit events, retention, and correction model are pending. |
| Currency/tax/withholding | All monetary concepts | BDT appears in examples, but an exclusive currency model and tax/withholding rules are not finalized. |

## 9. Database-Design Questions Requiring Clarification

These questions are collected for review; this proposal does not answer them.

### Structural decisions needed before a physical schema

1. **Identity and roles:** Can one account hold multiple roles? Are Customer, Seller, and Agent profiles attached to one shared identity, or are separate accounts allowed?
2. **Seat granularity:** Is each Seat a distinct bookable record, or does one booking record contain a Seat quantity? Can a Customer's several Seats share a booking record?
3. **Order formation:** Exactly when is a Customer Order created? Is an Order per Customer booking, per confirmed Seller Group, per Offer, or another unit? Can an Order include multiple Offers?
4. **Seat-to-Order mapping:** Can multiple booked Seats belong to one Order? Can one Seat or Order be divided across Orders or shipments?
5. **Shipment exceptions:** How should Lost Shipment, Partial Fulfillment, and Reshipment be represented while preserving the confirmed grouping rule of one Shipment per Product Offer + Destination Agent? Their handling remains `PENDING DECISION`; no exception workflow is proposed here.
6. **Agent and location model:** Is each fixed Collection Point uniquely owned by one Agent? Which geographic levels/identifiers are authoritative for Customer locations, Agent coverage, and point addresses?
7. **Product representation:** Is Offer-contained product information sufficient for Pilot V1, or is a reusable Product Catalog required? What is the approved Product Type taxonomy? The sources do not establish a shared catalog or taxonomy.

### Financial and lifecycle decisions needed for constraints

8. **Payment Deadline:** What purpose and effect, if any, should the retained Payment Deadline have when Product Price and Customer Platform Charge are paid in cash at pickup, Delivery Charge may be paid during transport or at pickup, and payment does not gate Seller Group Confirmation?
9. **Charge/payment cardinalities:** Can one payment cover multiple charge components? Can charges be paid in parts? How are Product Price + Customer Platform Charge represented when paid together, while Delivery Charge remains separately tracked?
10. **Order and charge linkage:** Are product/platform charges associated with each Seat, each Customer Order, or a booking/grouping of them? What is the persisted unit of Seller Platform Charge, which is fixed per Seat?
11. **Future Refunds:** Which charges are refundable in each cancellation scenario, how do refunds refer to original payments, and can a refund be partial or split?
12. **Settlement:** Is settlement one record per Customer Order, and how should adjustments, retries, or multiple payouts be represented?
13. **Offer snapshots:** Which Offer terms must remain fixed for existing bookings if Offer edits are allowed after bookings begin?
14. **Configuration history:** Do Delivery Charge estimation rules, charge amounts, and maximum limits need effective-date/version history? How is a purchase's applicable configuration identified?
15. **Status history and audit:** The Seller-failure decision and related operational actions after confirmation must be audited. What other status transitions/Admin decisions require retained history, and what correction/retention rules apply?

### Operational and data-lifecycle decisions

16. **Issue versus Dispute:** Are Agent Issue Reports and Customer Disputes separate records with a link, or one shared issue model with different reporters?
17. **Evidence/media:** Which metadata belongs in PostgreSQL, what stays in external storage, who may access it, and how long is evidence retained?
18. **Receipts:** Are Digital Receipts persisted documents/records or rendered from payment data? What fields are required for Customer receipts?
19. **Reviews:** Is a Seller review about the Seller, Product Offer, or Customer Order, and can a Customer submit more than one review for the same purchase?
20. **Currency and precision:** Is Pilot V1 BDT-only? What amount precision and rounding requirements apply?
21. **Historical retention:** Can participant profiles, Offers, Orders, payments, Shipments, evidence, or Admin decisions ever be deleted, or must they remain available for operational/accounting reasons?

## Proposal Boundary

This document is ready for product-owner review as a **conceptual database-design proposal** only. The ERD, cardinalities, module ownership, and integrity considerations above are not authorization to create a schema. Resolve or explicitly defer the questions above before producing physical database objects. No application code, SQL schema, Prisma schema, migration, or dependency change is included.
