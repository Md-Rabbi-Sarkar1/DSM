# Pilot V1 High-Level System Architecture

**Status:** Approved for Database Design
**Final consistency review:** Completed against all four approved business/planning documents; no blocking issues remain.
**Next planning phase:** Database Design.
**Architecture approval:** Approved for the database-design planning phase. Implementation and database implementation remain not authorized.
**Business sources of truth:** [BUSINESS_SPECIFICATION.md](./BUSINESS_SPECIFICATION.md), [BUSINESS_WORKFLOWS.md](./BUSINESS_WORKFLOWS.md), [STATE_TRANSITIONS.md](./STATE_TRANSITIONS.md), and [ROLE_PERMISSION_MATRIX.md](./ROLE_PERMISSION_MATRIX.md).

This document describes system boundaries and information flows only. It does not define database schemas, API endpoints, application code, or unresolved business behavior. Confirmed rules are identified as such; technical recommendations are explicitly labeled. `PENDING DECISION` items must not be resolved by this architecture.

## 1. Architecture Overview

### Overall shape

Pilot V1 uses a **Next.js web frontend** communicating over an API with a **Node.js modular-monolith backend**. The backend owns business operations and coordinates logical modules within one application boundary. **PostgreSQL** is the selected relational database. The web frontend and any future mobile client must not access the database directly.

The Pilot V1 fulfillment model represented by the system is:

**Direct Seller/Supplier → Collection Agent → Local Transport → Destination Agent → Customer pickup**

There is one Agent role with Collection and Destination functions. Local transport is arranged by the Collection Agent; the architecture does not introduce a Delivery Partner role. Pilot V1 does not include home delivery.

React Native is a future client, not part of Pilot V1. It is expected to communicate with the same backend API if and when it is approved for implementation. AI features inside the marketplace are out of scope.

### High-level architecture diagram

```mermaid
flowchart LR
    U[Customer / Seller / Agent / Admin]
    WEB[Next.js web frontend<br/>Pilot V1]
    API[Node.js API<br/>Modular monolith]
    AUTH[Identity and access]
    BIZ[Business modules<br/>Offers, Seats, Orders, Payments,<br/>Fulfillment, Disputes, Settlements]
    OPS[Admin and Agent operations]
    PG[(PostgreSQL)]
    ADAPTERS[External-service adapters]
    OTP[SMS / OTP provider<br/>provider PENDING DECISION]
    PAYOUT[Seller payout providers<br/>provider PENDING DECISION]
    MSG[Notification service<br/>provider PENDING DECISION]
    MEDIA[Image / evidence storage<br/>provider PENDING DECISION]
    MOBILE[React Native client<br/>future; outside Pilot V1]

    U --> WEB
    WEB -->|API communication| API
    API --> AUTH
    API --> BIZ
    API --> OPS
    AUTH --> PG
    BIZ --> PG
    OPS --> PG
    API --> ADAPTERS
    ADAPTERS --> OTP
    ADAPTERS --> PAYOUT
    ADAPTERS --> MSG
    ADAPTERS --> MEDIA
    MOBILE -. future API client .-> API
```

### Why a modular monolith

- The requested architecture style is a modular monolith, and the Pilot V1 workflows share transactional concerns such as Seat reservation, pickup payment recording, Orders, and Agent handoffs. Refund processing is a future feature.
- One backend application keeps the initial deployment and operations simpler than a distributed service system, while module boundaries make responsibilities explicit.
- The backend API boundary separates web presentation from business operations and leaves a path for a future React Native client.
- PostgreSQL is the selected database technology; the data model, transaction boundaries, and deployment topology are not designed here.

**Technical recommendation:** Keep business modules as separately owned areas inside the Node.js application and make their interactions explicit. This is a design recommendation, not a confirmed business rule; final module boundaries remain `PENDING DECISION`.

## 2. System Components

The components below are logical responsibilities, not separate deployable services. They may be grouped differently after module-boundary review. No database tables or schemas are proposed.

| Component | Responsibility and what it manages | Communicates with |
|---|---|---|
| **Next.js web frontend** | Pilot V1 user-facing web experience for Customers, Sellers, Agents, and Admin. Presents workflows and sends user actions to the backend API. | Node.js API. It does not access PostgreSQL or external providers directly. |
| **Backend API and application coordination** | Receives web-client requests, applies authorization, coordinates business modules, and returns results. Exact API conventions and endpoint design are pending. | Identity/access, business modules, operational modules, PostgreSQL through backend responsibilities, and external-service adapters. |
| **Identity and participant access** | Supports Customer mobile OTP registration and the approved Seller registration process. Applies role-aware access to platform functions. Exact authentication/session mechanisms and Agent/Admin onboarding are pending. | Backend API, Seller approval, Admin operations, and the OTP integration adapter. |
| **Seller approval and Agent administration** | Supports Admin approval of Sellers and Admin management of Agents, fixed Collection Points, coverage areas, availability, and assignments. Agent onboarding details remain pending. | Identity/access, Offer/fulfillment operations, and Admin-facing web views. |
| **Product Offer and availability** | Supports Seller Product Offers and the offer information required by the approved specification, including Seat-related terms, stock, deadlines, and selected Collection Agent. Offer publication and status transitions that are not specified remain pending. | Seller access, Seat booking, Agent assignment information, media storage adapter, and Admin operations. |
| **Seat booking and Group Buying** | Applies the shared Offer/Seat model to Individual Purchase and Group Buying, including multiple Seats per Customer, stock reservation/release, and payment-independent Seller Group Confirmation. Payment is not required at booking. | Offer/availability, pickup payment recording/verification, Orders, Customer-selected Destination Agent, and notifications. |
| **Payment and charge coordination** | Coordinates cash recording and Agent-workflow verification for Customer Product Price and Customer Platform Charge at pickup, separately tracked Delivery Charge payable in cash during transport or at pickup, Seller Platform Charge payable in cash at Seller handover, and receipts. Refund processing is a future feature; unresolved payment policy remains pending. | Seat/Order workflows, Agent operations, future refund operations, and settlement. Online Payment is outside Pilot V1. |
| **Order and fulfillment coordination** | Coordinates Customer Orders through Seller handover, Shipment association, Destination Agent receiving, pickup, OTP handover, and completion, using confirmed business rules. It keeps each Customer Order identifiable within a shared Shipment. | Seat booking, payment, Agent operations, Shipment, disputes, notifications, and settlement eligibility. |
| **Agent and Shipment operations** | Supports Collection and Destination functions of the same Agent role: product inspection and handover records, per-Order actual quantity/evidence recording for Seller handover shortages, local transport arrangements, Shipment records, receiving records, pickup readiness, and overdue-pickup escalation. | Orders, Offers, payment records, dispute handling, Admin operations, and notifications. |
| **Dispute, cancellation, and future Refund operations** | Provides the operational path for evidence review and Admin decisions on disputes, Seller cancellation requests, penalties, and exceptions. When Seller cannot fulfill after confirmation, Admin chooses whether to hold or cancel the affected Offer/Order, or take another appropriate operational action; the decision and related actions are recorded in the audit trail. Refund processing is a future feature. Status names and detailed lifecycle remain pending where specified. | Orders, Agent/Shipment evidence, payment coordination, future refund operations, and Admin operations. |
| **Seller settlement operations** | Determines that settlement eligibility is per completed Customer Order and coordinates the approved payout methods. Calculation, release process, reconciliation, and schedule remain pending. | Order completion, payment/fund records, Admin operations, and payout provider adapters. |
| **Notification coordination** | Initiates the specified OTP, pickup-ready, reminder, and other approved notifications. Channels, provider, templates, retries, and delivery guarantees are pending. | Identity, Orders, Agent operations, and notification adapter. |
| **Media and evidence coordination** | Supports product images and operational/dispute photos referenced by the workflows. Storage provider and access/retention policy are pending. | Offer, Agent handover/receiving, Shipment, Dispute, and media-storage adapter. |
| **PostgreSQL** | Selected relational persistence for the platform. This architecture does not define entities, tables, schemas, indexes, or migrations. | Accessed by the backend only; logical data ownership follows approved module boundaries once decided. |

### Module communication

**Technical recommendation:** Within the modular monolith, modules should coordinate through explicit application-level calls and shared transaction boundaries where required. The exact module boundaries, transaction strategy, background-job mechanism, and event/message infrastructure are `PENDING DECISION`; no queue or separate service is assumed.

## 3. User and Role Interaction

The web frontend presents role-appropriate workflows. The backend must enforce permissions; hiding a user-interface control alone is not authorization.

### Customer

- Registers using mobile OTP; Customer NID is not mandatory.
- Browses Offers and purchases individually or through Group Buying using the same Offer/Seat/Order model.
- May book multiple Seats, selects a Destination Agent, and can update location/contact details.
- Uses the available payment options, tracks Orders/Shipments, collects from the Destination Agent Collection Point, and uses Order ID/OTP for handover.
- May raise a Dispute before OTP confirmation.

### Direct Seller / Supplier

Direct Seller and Direct Supplier are the same role.

- Registers with the required Seller information; Admin approval is required before publishing or selling.
- Creates Offers, chooses a Collection Agent, and hands products over to that Agent.
- May Group Confirm under the approved rules and pays Seller Platform Charge at handover.
- Cannot independently cancel a confirmed Group/Order; cancellation requires an Admin decision.
- Whether a Seller may also purchase as a Customer is `PENDING DECISION` in the Role Permission Matrix.

### Agent

Collection Agent and Destination Agent are **functions of one Agent role**, not separate platform roles.

- In the Collection function, receives and inspects Seller products, records handover details/issues, and arranges local transport to a Destination Agent.
- In the Destination function, receives and inspects products, confirms each Customer Order separately, holds affected Orders when needed, records applicable cash payments, and hands products to Customers after Order ID/OTP and required payment checks.
- Agent availability, holidays, and temporary closure can be updated by Agents; Admin can also control availability.
- The responsible Agent records and verifies cash payments under the applicable workflow before the corresponding handover is completed. Agent onboarding and authentication specifics remain pending.

### Admin / Platform Operations

- Approves Sellers and manages Agents, Collection Points, coverage, availability, assignments, platform charges, and Delivery Charge estimation rules/maximum limits.
- Reviews operational issues, Disputes, evidence, Seller cancellation requests, penalties, and exceptional cases. Refund decisions/processing are future scope.
- When Seller cannot fulfill after Seller Group Confirmation, reviews the affected Offer/Order and decides whether to hold or cancel it, or take another appropriate operational action. Records the decision and related operational actions in the audit trail; a problem affecting one Customer Order does not automatically stop or cancel other unaffected Orders in the same Shipment.
- Manages platform operations and settlements.
- Exact Admin permission hierarchy, override capabilities, and audit requirements are `PENDING DECISION`.

### Excluded roles and capabilities

Pilot V1 has no Reseller role, no Seat Transfer, and no separate Delivery Partner role. There is no home-delivery workflow. AI is not a marketplace component.

## 4. Agent Workflow Architecture

```mermaid
flowchart LR
    SELLER[Direct Seller / Supplier]
    COLLECT[Collection Agent<br/>receives and inspects]
    TRANSPORT[Local Transport<br/>arranged by Collection Agent]
    DEST[Destination Agent<br/>receives and stores]
    CUSTOMER[Customer<br/>pickup at Collection Point]
    SYSTEM[Platform records<br/>handoffs, Orders, Shipment, issues]
    ADMIN[Admin review / operations]

    SELLER -->|Product handover| COLLECT
    COLLECT -->|Shipment and transport handoff| TRANSPORT
    TRANSPORT -->|Product delivery between Agent points| DEST
    DEST -->|Order ID + OTP handover| CUSTOMER
    SELLER -. handover record .-> SYSTEM
    COLLECT -. receipt / Shipment / issue records, including per-Order shortage quantity and evidence .-> SYSTEM
    DEST -. receiving / Order / pickup records .-> SYSTEM
    SYSTEM --> ADMIN
    ADMIN -. decisions on reported issues .-> SYSTEM
```

1. **Seller → Collection Agent:** Seller selects a Collection Agent for the Offer and hands over products at the specified time. The Agent records quantity, visible condition, packaging, photos, date/time, and issues. For a shortage, the Agent records actual received quantity for the affected Customer Order, evidence/photos and details, escalates the Order to Admin, and keeps it on hold until Admin decides. Seller Platform Charge must be confirmed before handover is complete.
2. **Collection Agent → Local Transport:** The Collection Agent creates a Shipment when sending products and arranges local transport. Shipment grouping is by Product Offer + Destination Agent; Customer Orders and allocations remain separately identifiable.
3. **Local Transport → Destination Agent:** The Destination Agent records quantity, condition, packaging, photos, receiving time, and issues. Each Customer Order is confirmed as received separately. An issue affecting one Customer Order does not automatically block other Orders in the Shipment.
4. **Destination Agent → Customer:** After receipt confirmation, the Customer is notified that the product is ready at the Collection Point. At pickup, the Customer provides Order ID, inspects the product, and provides OTP if satisfied. Required payments must be verified before handover completes.
5. **Exceptions:** A Seller handover shortage is escalated to Admin; the affected Order remains on hold until Admin decides, while unaffected Orders in the same Shipment continue normally. Record the Admin decision and related actions in the audit trail. No automatic cancellation, replacement, refund, penalty, or financial adjustment is defined for a shortage. The specific Admin resolution and affected-Order release transition remain pending. Other Agent-reported issues and Customer Disputes are reviewed by Admin as specified; detailed states and remedies remain pending where the source documents say so.

There is no Delivery Partner handoff and no home delivery in Pilot V1.

## 5. High-Level Data Flow

Diagrams show system interactions and confirmed business events only. `PENDING DECISION` labels identify branches that must not be guessed. They are not API designs.

### 5.1 User registration and Seller approval

```mermaid
flowchart TD
    CUSTOMER[Customer submits mobile number] --> OTP[OTP verification through provider]
    OTP --> CREG[Customer registration]
    SELLER[Seller submits NID, mobile, business information] --> REVIEW[Admin review]
    REVIEW -->|Approved| SELLER_ACTIVE[Seller may publish / sell]
    REVIEW -->|Other outcomes| SELLER_PENDING[Rejection, resubmission, suspension transitions: PENDING DECISION]
    AGENT[Agent appointment / onboarding] --> AGENT_ADMIN[Admin manages Agent operations]
    AGENT --> AGENT_PENDING[Exact Agent onboarding and verification: PENDING DECISION]
```

Customer registration requires mobile OTP. Seller approval is required before selling. Agent onboarding details are not defined. Authentication/session architecture is covered under Pending Architecture Decisions.

### 5.2 Product Offer creation

```mermaid
flowchart LR
    APPROVED[Approved Seller] --> CREATE[Create Product Offer with specified Offer and Seat information]
    CREATE --> SELECT[Select Collection Agent]
    SELECT --> VISIBILITY{When/how Offer becomes visible: PENDING DECISION}
    VISIBILITY --> CUSTOMER[Customer views available Offer]
    CREATE --> ASSET[Product image]
    ASSET --> STORAGE[Media storage adapter]
```

The Offer fields are specified in the business documents. The exact Offer status and transition from creation to Customer visibility are pending.

### 5.3 Individual Purchase and Group Buying

```mermaid
flowchart TD
    CUSTOMER[Customer selects Offer] --> MODE{Individual or Group Buying}
    MODE -->|Either| BOOK[Book one or more Seats]
    BOOK --> RESERVE[Reserve corresponding stock immediately]
    RESERVE --> DEST[Select Destination Agent for pickup]
    DEST --> CONFIRM[Seller Group Confirmation]
    SELLER[Seller may Group Confirm before either deadline] --> CONFIRM
    CONFIRM --> ACTIVE[Active Seat Bookings may be included regardless of payment status]
    ACTIVE --> ORDER[Customer Order / fulfillment]
    ORDER --> PICKUP[Customer collects product at Destination Agent point]
    PICKUP --> PAY[Product Price and Customer Platform Charge paid in cash at pickup]
    PICKUP --> DELIVERY[Delivery Charge paid in cash during transport or at pickup]
    PAY --> VERIFIED[Any applicable unpaid Customer-side Charge recorded and verified before handover]
    DELIVERY --> VERIFIED
```

Individual Purchase and Group Buying share the Offer/Seat/Order and Shipment model. Seller Group Confirmation is independent of payment status; active Seat Bookings may be included without booking-time payment. Product Price and Customer Platform Charge are paid in cash at pickup; Delivery Charge may be paid in cash during transport or at pickup. Any applicable unpaid Customer-side Charge must be recorded and verified before handover. The purpose/effect of Payment Deadline under this flow remains `PENDING DECISION`.

### 5.4 Payment and charges

```mermaid
flowchart TD
    CUSTOMER[Customer charges] --> PRODUCT[Product Price + Customer Platform Charge]
    CUSTOMER --> DELIVERY[Delivery Charge, tracked separately]
    PRODUCT --> CASH[Cash at pickup, recorded and verified by responsible Agent]
    DELIVERY --> ESTIMATE[Estimate shown before purchase]
    ESTIMATE --> LIMIT[Admin defines estimation rules and maximum]
    DELIVERY --> PAY_TIMES[Cash during transport or at pickup]
    LIMIT --> CAP[Customer charge must not exceed maximum]
    COST[Actual transport cost] --> COMPARE[Compare with collected Delivery Charge]
    COMPARE -->|Actual higher| PLATFORM_BEAR[Platform bears excess; no extra Customer charge]
    COMPARE -->|Actual lower| PLATFORM_REVENUE[Difference remains Platform revenue]
    SELLER[Seller Platform Charge] --> SELLER_PAY[Seller pays cash separately at Collection Agent handover]
    SELLER_PAY --> RECEIPT[Seller Digital Receipt]
```

The Customer sees an estimated Delivery Charge before purchase. Product Price and Customer Platform Charge are paid together in cash at pickup; Delivery Charge may be paid in cash during transport or at pickup. Any applicable unpaid Customer-side Charge must be collected and verified before handover. The source says estimated transport cost depends on Product Type and Quantity and that Admin configures estimation rules and a maximum; the estimation methodology remains `PENDING DECISION`. Separately, actual transport cost allocation is based on Product Type and Quantity, with the exact formula `PENDING DECISION`. Weight, volume, and handling complexity are not confirmed actual-cost allocation factors for Pilot V1. Cash-payment verification details and settlement operations remain unresolved; no Online Payment integration is included.

### 5.5 Product Collection, Shipment, receiving, and Customer pickup

```mermaid
flowchart LR
    SELLER[Seller handover] --> COLLECT[Collection Agent records inspection and handover]
    COLLECT --> SHIP[Collection Agent creates Shipment and arranges local transport]
    SHIP --> GROUP[Shipment grouped by Product Offer + Destination Agent]
    GROUP --> RECEIVE[Destination Agent records receiving]
    RECEIVE --> ORDERS[Confirm each Customer Order separately]
    ORDERS --> READY[Pickup-ready notification with Order ID, point, deadline]
    READY --> PICKUP[Customer presents Order ID and inspects product]
    PICKUP --> DISPUTE{Problem before OTP?}
    DISPUTE -->|Yes| HOLD[Dispute / affected Order held for Admin review]
    DISPUTE -->|No| CHECKS[Agent verifies OTP and required payments; exact sequence: PENDING DECISION]
    CHECKS --> COMPLETE[Record handover and complete Order]
```

The order of inspection, any outstanding Delivery Charge payment, OTP, and completion is `PENDING DECISION`. The diagram intentionally does not prescribe that sequence beyond the confirmed requirements.

### 5.6 Dispute, Refund, and Seller settlement

Refund processing is a future feature; the diagram retains it as a future design concept, not a Pilot V1 workflow.

```mermaid
flowchart TD
    ISSUE[Customer or Agent identifies an issue, Seller cannot fulfill after confirmation, or handover shortage occurs] --> REPORT[Dispute / Issue Report with evidence; shortage includes actual quantity for affected Order]
    REPORT --> TYPE{Seller handover shortage?}
    TYPE -->|Yes| SHORTAGE_HOLD[Hold affected Order until Admin decision]
    SHORTAGE_HOLD --> SHORTAGE_ADMIN[Admin reviews shortage and decides]
    SHORTAGE_ADMIN --> SHORTAGE_AUDIT[Record decision and related actions in audit trail]
    SHORTAGE_ADMIN -. unaffected Orders continue .-> UNAFFECTED[Other unaffected Orders continue]
    TYPE -->|No| ADMIN[Admin reviews affected Offer/Order]
    ADMIN --> DECIDE[Admin decides applicable operational action]
    DECIDE --> HOLD[Hold affected Offer/Order]
    DECIDE --> CANCEL[Cancel affected Offer/Order]
    DECIDE --> OTHER[Another appropriate operational action]
    CANCEL --> REFUND[If applicable, follow future Refund Policy]
    DECIDE --> AUDIT[Record Admin decision and related operational actions in audit trail]
    ORDER[Customer receives product; Order completes] --> ELIGIBLE[Settlement eligibility for that Customer Order]
    ELIGIBLE --> PAYOUT[Seller payout: Bank Transfer, bKash, or Nagad]
    PAYOUT --> SETTLEMENT_PENDING[Calculation, schedule, reconciliation, release workflow: PENDING DECISION]
```

For a Seller handover shortage, the diagram does not define automatic cancellation, replacement, Refund, penalty, or financial adjustment. Any Refund requirement follows the future Refund Policy; eligibility, amount, and processing remain `PENDING DECISION`. Settlement calculations, processing timelines, and exact execution workflows remain pending. Settlement eligibility is per completed Customer Order; Seller need not wait for all Customers in a Shipment/Group.

## 6. External Integrations

External systems are represented as replaceable integration boundaries where appropriate. No provider is selected by this architecture.

| Integration area | Purpose in Pilot V1 | Status |
|---|---|---|
| **SMS / OTP provider** | Deliver Customer mobile OTP; SMS may also support notifications. | Provider selection, delivery guarantees, retry behavior, and templates are `PENDING DECISION`. |
| **Cash payment recording** | Responsible Agent records cash received at the applicable point or during transport, and follows the applicable workflow to verify it before handover; the system records the payment and receipt. | This is an operational workflow, not an external payment-provider integration. Cash custody and reconciliation are `PENDING DECISION`. |
| **Online Payment (future scope)** | Not part of Pilot V1. It may be considered in a future phase. | No provider integration or verification workflow is designed in this Pilot V1 architecture. |
| **Seller payout providers** | Seller may receive settlement through Bank Transfer, bKash, or Nagad. | Provider/workflow selection, calculation, schedule, release, and reconciliation are `PENDING DECISION`. |
| **Notification service** | Send pickup-ready information and reminders; the specification refers to SMS/App notifications. | Provider, exact channels, templates, retries, and whether email is needed are `PENDING DECISION`. |
| **Image / evidence storage** | Store product images and handover, Shipment, receiving, and Dispute evidence photos. | Provider, access policy, retention, and deletion rules are `PENDING DECISION`. |
| **Local transport** | Move products between Agent points, arranged by the Collection Agent. | No transport-provider system or integration is specified; do not assume one. |

## 7. Security and Access Control Overview

### Confirmed security-related business rules

- Customer registration requires mobile OTP; Customer NID is not mandatory.
- Seller registration requires NID, mobile number, and business information; Admin approval is required before publishing or selling.
- Agent and Admin access are operationally managed, but their authentication details are not specified.
- The responsible Agent records and verifies required cash payments before the corresponding handover is completed.
- Product handover requires Order ID identification and OTP verification, and all required payments must be verified before completion.
- Admin reviews Disputes, refunds, Seller cancellation requests, penalties, and exceptions.
- A Customer may raise a Dispute before OTP handover confirmation.

### Access-control approach

**Technical recommendation:** Enforce role and action permissions in the backend API, with the web frontend reflecting—but not defining—the permissions. Keep Customer, Seller, Agent, and Admin responsibilities distinct. Collection and Destination are Agent functions, not separate identities. Do not introduce Reseller or Delivery Partner roles.

Role-specific permissions should follow [ROLE_PERMISSION_MATRIX.md](./ROLE_PERMISSION_MATRIX.md). Where that matrix says `PENDING DECISION`, the architecture must not grant an assumed permission.

### Sensitive-operation safeguards

**Technical recommendation:** Require backend authorization and traceable records for sensitive actions such as Seller approval, Group Confirmation, cash-payment recording, Agent handoff/receiving, OTP handover, Admin dispute decisions, refunds, and settlement release. This is a security design recommendation; exact audit requirements, Admin permission separation, and approval controls remain `PENDING DECISION`.

Do not assume a password policy, MFA requirement, session lifetime, encryption/key-management approach, data-retention period, or Admin override flow; these are not finalized in the source documents.

## 8. Pending Architecture Decisions

These items cannot be finalized by the high-level architecture. Keep them `PENDING DECISION` until product/technical owners decide them.

### Business-dependent architecture

- Purpose and effect of Payment Deadline under the confirmed pickup-payment flow.
- Exact Offer, Seat, Payment, Order, Shipment, Dispute, and future Refund status vocabularies and transitions.
- Exact Order creation timing and the relationship between Seller Group Confirmation, Customer Orders, and fulfillment.
- Cash payment recording/verification behavior and cash-payment reconciliation workflow. Online Payment and its provider integration/verification workflow are outside Pilot V1 and may be considered in a future phase.
- Settlement calculation, payout schedule, deductions, reconciliation, and release authority.
- Delivery Charge estimation methodology/configuration, including maximum-limit application, and the separate actual transport cost allocation formula using the confirmed Product Type and Quantity basis.
- Pickup inspection/payment/OTP/completion ordering; exact status transitions and detailed lifecycle handling for Admin hold/cancel/other actions, and cancellation outcomes for other fulfillment-stage scenarios.
- Agent onboarding/verification, transport deadlines, lost Shipment process, and transport-damage responsibility.
- Notification channels/templates and media access/retention policy.

### Technical architecture

- Final module boundaries and ownership within the modular monolith.
- API conventions, versioning, error handling, and request/response contracts.
- Authentication/session strategy and Agent/Admin identity provisioning.
- PostgreSQL deployment topology, transaction boundaries, stock reservation concurrency approach, and backup/recovery objectives. No data model is proposed here.
- Hosting, deployment, CI/CD, monitoring, logging, availability, and scaling approach.
- Background-job/scheduling mechanism for deadlines, reminders, Offer expiry, and other time-based operations.
- Whether asynchronous messaging is required; no queue or event bus is assumed.
- OTP/SMS, seller payout, notification, and media providers.
- Security controls, secrets management, encryption specifics, audit retention, and Admin permission hierarchy.

### Non-blocking pending decisions and gaps

1. **Payment Deadline:** Product Price and Customer Platform Charge are paid in cash at pickup; Delivery Charge may be paid in cash during transport or at pickup. Payment does not gate Seller Group Confirmation. The retained Payment Deadline's purpose/effect on active bookings remains `PENDING DECISION`; it is not a decision for architecture.
2. **Incomplete lifecycles:** The state-transition document identifies missing initial Offer states, full Seat/Order/Shipment/Dispute/Refund transitions, and pickup/payment/OTP sequencing. These are not architecture choices to infer.
3. **Provider and security details:** Provider selection, authentication/session policy, Admin permission hierarchy, audit requirements, and deployment/security controls are not settled.

## Architecture decisions and boundaries in this proposal

### Technical direction supplied for this design

- Node.js backend.
- PostgreSQL database.
- Next.js web frontend.
- API-based frontend/backend communication.
- Modular Monolith style.
- React Native is future scope, not Pilot V1 implementation.

### Technical recommendations in this design

- Keep the API as the only client-facing path to business operations and PostgreSQL.
- Organize backend responsibilities into explicit logical modules within one modular-monolith application.
- Isolate external providers behind adapters so provider selection does not determine business rules.
- Enforce authorization in the backend and keep sensitive operational actions traceable.

These recommendations do not approve business rules, module boundaries, providers, deployment choices, or database design.
