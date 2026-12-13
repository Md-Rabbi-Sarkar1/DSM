# BUSINESS_SPECIFICATION.md

**Project:** Bangladesh-focused Direct Seller Marketplace\
**Document status:** Working specification compiled from confirmed
conversation decisions\
**Version:** 1.0\
**Purpose:** Primary business source of truth for planning the Pilot V1
marketplace.

> **Important:** This document separates confirmed decisions from
> unresolved decisions. Anything marked `PENDING DECISION` must not be
> implemented based on assumptions. If this document conflicts with an
> older proposal or generated document, this document takes precedence
> unless the product owner explicitly changes it.

------------------------------------------------------------------------

## 1. Product Overview

The platform connects Direct Sellers/Suppliers with Customers. Sellers
publish product offers, and customers can purchase individually or
participate in group buying.

The platform operates a local Agent network to collect products from
sellers, move products between Agent locations through locally arranged
transport, and make products available for customer pickup at a
Destination Agent's Collection Point.

The Pilot V1 model is:

**Direct Seller/Supplier → Collection Agent → Local Transport →
Destination Agent → Customer Pickup**

The platform manages the marketplace, payments/records, Agents, shipment
tracking, customer support, disputes, and operational oversight. Refund
processing is a future feature retained in the design roadmap.

### Core principles

-   No reseller layer.
-   No separate Delivery Partner role in Pilot V1.
-   Customers may buy individually or through group buying.
-   Group Buying and Individual Purchase use the same Offer, Seat,
    Order, payment, and fulfillment model wherever applicable.
-   A customer collects the product from the selected Destination
    Agent's Collection Point in Pilot V1.
-   The platform should keep the customer experience flexible and
    simple.
-   AI coding agents are development tools only; AI features inside the
    marketplace are not part of Pilot V1.

------------------------------------------------------------------------

## 2. Roles and Responsibilities

### 2.1 Customer

A Customer can: - Register using mobile OTP. - Browse and purchase
product offers. - Buy individually or participate in Group Buying. -
Book multiple Seats in an Offer. - Choose a Destination Agent for their
order. - Pay in cash at the applicable Agent point or to the responsible
Agent during transport, subject to the payment rules below. - Provide
and update their delivery/pickup
location details. - Track their order and shipment. - Collect products
from the Destination Agent's Collection Point. - Inspect the product
before confirming receipt with OTP. - Raise a Dispute before confirming
handover if there is a problem.

Customer NID is **not mandatory**.

### 2.2 Direct Seller / Supplier

Direct Seller and Direct Supplier are the same role. A Seller sells
their own products directly to Customers.

A Seller can: - Register and submit required verification information. -
Create Product Offers. - Set Offer and Seat-related quantities, prices,
and deadlines. - Select a Collection Agent for an Offer. - Handover
products to the selected Collection Agent. - Pay Seller Platform Charge
at the Collection Agent point. - Receive Seller settlement after the
corresponding Customer Order is completed, subject to settlement rules.

A Seller cannot: - Sell through a Reseller role (there is no Reseller
role). - Independently cancel a Group/Order after confirmation without
Admin approval.

### 2.3 Agent

Agents are local representatives/employees of the platform. Each Agent
has a fixed Collection Point.

An Agent can perform both functions: - **Collection function:** receive
products from Sellers. - **Distribution/pickup function:** receive
products from other Agents and hand them over to Customers.

Agent responsibilities include: - Inspecting products at
handover/receipt. - Recording quantities, visible condition, packaging,
photos, date/time, and issues. - Creating Shipment and
handover/receiving records. - Recording cash payments received at an
Agent point or during transport, as applicable. - Issuing or enabling
digital receipts. - Verifying
Customer Order ID and OTP at product handover. - Sending pickup
reminders and escalating overdue pickups to Admin.

There is no separate Delivery Partner role in Pilot V1. The Collection
Agent arranges local transport between Agent points.

Agent ratings/reviews are not required. The platform monitors Agent
performance internally.

### 2.4 Admin / Platform Operations

Admin responsibilities include:

- Approving Seller registrations.
- Managing Agents, fixed Collection Points, coverage areas, availability,
  and assignments.
- Defining platform charges and Delivery Charge estimation rules and
  maximum limits.
- Reviewing operational delays, issues, Disputes, and evidence.
- Reviewing Seller inability-to-fulfill situations after Seller Group
  Confirmation and deciding whether to hold the affected Offer/Order,
  cancel it, or take another appropriate operational action.
- Deciding penalties and exceptional cases.
- Recording the Admin decision and related operational actions in the
  audit trail.
- Monitoring Agent performance internally.
- Managing platform operations and settlements.

Refund decisions are future scope; authority and policy remain
**PENDING DECISION**.

------------------------------------------------------------------------

## 3. Registration and Verification

### 3.1 Customer Registration

-   Mobile number verification by OTP is required.
-   Customer NID is not mandatory.
-   Customer provides location/contact details for order and pickup
    operations.
-   Customer can update their location details later.

### 3.2 Seller Registration

Seller registration requires: - NID - Mobile Number - Business
Information - Admin Approval

A Seller cannot publish/sell until Admin approval is granted.

### 3.3 Agent Registration / Appointment

Agents are platform representatives. Admin manages Agent onboarding and
operational assignment.

**PENDING DECISION:** Exact Agent onboarding documents,
employment/contract terms, and verification process.

------------------------------------------------------------------------

## 4. Customer Location and Destination Agent

Customer location information may include: - Division - District -
Upazila/Thana - Area/Locality - Detailed Address

The Customer chooses their Destination Agent at order/booking time.

Rules: - Customer collects the product from the selected Destination
Agent's fixed Collection Point in Pilot V1. - Customer may change the
Destination Agent before Seller Group Confirmation, subject to the new
Agent's coverage area and availability. - After Seller Group
Confirmation, changing the Destination Agent requires Admin approval. -
One area may have multiple Agents. - Agents have working hours and may
update availability, holidays, or temporary closure. Admin can also
control Agent availability. - If the selected Agent is unavailable,
Customer may choose another suitable Agent. - If no suitable Agent is
available, the order is not accepted. - Agents are expected to have
adequate storage capacity. There is no user-facing/system-enforced
maximum storage-capacity limit in the current rules; the platform must
ensure Agents are adequately equipped.

------------------------------------------------------------------------

## 5. Product Offers

A Seller creates a Product Offer with at least the following
information:

-   Product Image
-   Product Name
-   Product Description
-   Unit
-   Quantity per Seat
-   Price per Seat
-   Minimum Seats
-   Maximum Seats
-   Offer Closing Date
-   Payment Deadline
-   Product Handover Time
-   Available Stock
-   Selected Collection Agent

### 5.1 Seat Model

An Offer is expressed in Seats.

Example: - Quantity per Seat: 5 kg rice - Price per Seat: BDT 250 -
Minimum Seats: 5 - Five Seats represent 25 kg and BDT 1,250.

Rules:

- Customer may book multiple Seats.
- Booking a Seat immediately reserves the corresponding stock.
- Customers do not need to pay when creating a Seat Booking. Customer
  payment is collected when the Customer collects the product from the
  Destination Agent's Collection Point.
- The purpose and effect of the Offer's Payment Deadline under this
  pickup-payment flow are **PENDING DECISION**. Do not cancel a booking
  solely because payment was not made at booking.
- Minimum Seats is a target, not a mandatory threshold for Seller
  confirmation. Seller may confirm a Group even if the Minimum Seat
  target has not been reached.
- Maximum Seats and Available Stock must be respected.

### 5.2 Individual Purchase and Group Buying

There is no separate fulfillment model for Individual Purchase versus
Group Buying.

-   Individual Purchase can be represented as one or more Seats.
-   Minimum Seat can be 1, allowing a Customer to purchase alone.
-   Multiple Customers can book Seats under the same Offer.
-   The same Offer/Seat and order rules apply to both purchase types.
-   Do not create separate shipment logic merely because an order was
    Individual Purchase or Group Buying.

### 5.3 Offer Closing Date and Payment Deadline

These are separate Offer fields:

-   **Offer Closing Date:** deadline after which new Seat Bookings stop.
-   **Payment Deadline:** retained as an Offer field. Its purpose and
    effect under the confirmed pickup-payment flow are **PENDING
    DECISION**; it is not a requirement to pay when creating a Seat
    Booking.

Seller may Group Confirm before either deadline.

### 5.4 Seller Group Confirmation

-   Seller can confirm the Group before either deadline if they choose.
-   Seller Group Confirmation does not depend on whether a Seat has
    already been paid.
-   Active Seat Bookings may be included in Seller Group Confirmation
    without booking-time payment.
-   When Seller confirms:
    -   New Seat Booking stops.
    -   The active Seat Bookings included in the confirmation become
        confirmed for fulfillment.
-   Seller may confirm even if Minimum Seats has not been reached.
-   After Seller confirmation, ordinary Customer cancellation is not
    allowed.
-   Seller cannot independently cancel the confirmed Group/Order. Seller
    must submit a Cancellation Request to Admin.

### 5.5 Offer Expiry Without Seller Confirmation

If Offer Closing Date passes and Seller has not confirmed, the system
automatically cancels the Offer, cancels its active Seat Bookings, and
returns their reserved stock to Available Stock. Cancellation does not
depend on payment status.

Refund processing is a future feature. Refund eligibility, amount,
execution timing, and supported methods remain **PENDING DECISION**.

------------------------------------------------------------------------

## 6. Booking and Payment

### 6.1 Customer Payment Components

Customer may be charged: - Product Price - Customer Platform Charge -
Delivery Charge

Customer Platform Charge is fixed per Seat.

The same Customer Platform Charge rule applies to Individual Purchase
and Group Buying.

### 6.2 Product Price and Customer Platform Charge

-   Customer pays Product Price and Customer Platform Charge together.
-   Customer payment is collected when the Customer collects the
    product at the selected Destination Agent's Collection Point.
-   The supported Pilot V1 method is cash. The Customer pays at pickup
    to the Destination Agent.
-   A Customer does not need to make a payment when creating a Seat
    Booking. Booking immediately reserves stock independently of
    payment status.
-   Required Customer-side payment must be completed and verified before
    the product is handed over.
-   Customer must select a Destination Agent for pickup. The payment
    status does not change Seller Group Confirmation eligibility.

The purpose and effect of the Offer's Payment Deadline under this
pickup-payment flow are **PENDING DECISION**. Charge/payment record
cardinality and transaction grouping remain **PENDING DECISION**.
Online Payment is excluded from Pilot V1 and may be considered in a
future phase; no provider integration or verification workflow is
designed here.

### 6.3 Cash Payment Recording and Verification

-   The responsible Agent records each cash payment in the system.
-   The responsible Agent follows the applicable workflow to verify the
    recorded cash payment before the corresponding handover is completed.
-   Payment status vocabulary, verification steps, correction handling,
    and transaction/allocation rules remain **PENDING DECISION**.

### 6.4 Cash on Pickup at Destination Agent

For Cash on Pickup, the Destination Agent receives cash at the
Collection Point, records the payment in the system, and follows the
applicable workflow to verify it before product handover. The system
updates the payment record/status. The Customer receives a Digital
Receipt.

### 6.5 Customer Platform Charge Refund

Refund processing is a future feature and is not part of the confirmed
Pilot V1 pickup-payment flow. The following policy statements are
retained for future design and are not an authorization to implement
refunds:

-   If Customer is not at fault and an Order is cancelled, Customer
    Platform Charge is included in the Full Refund.
-   If Customer cancels voluntarily, the previously defined Cancellation
    Policy applies.
-   Admin reviews exceptional refund cases.

Refund eligibility, amount, payment linkage, and execution remain
**PENDING DECISION**.

------------------------------------------------------------------------

## 7. Seller Platform Charge and Settlement

### 7.1 Seller Platform Charge

-   Seller Platform Charge is fixed per Seat.
-   Seller and Customer both pay a Platform Charge.
-   Seller's Platform Charge is collected separately; it is not deducted
    from Customer's payment.
-   Seller pays in cash to the Collection Agent at the
    Seller-to-Collection-Agent handover.
-   The Agent records and verifies the payment according to the
    applicable workflow.
-   Handover is not completed until the Seller Platform Charge payment
    is verified/confirmed.
-   Seller receives a Digital Receipt containing:
    -   Amount
    -   Payment Method
    -   Transaction ID (where applicable)
    -   Payment Date and Time
    -   Related Offer/Order ID

### 7.2 Seller Platform Charge Refund

Refund processing is a future feature. These policy statements are
retained for future design; refund implementation and unresolved
outcomes remain **PENDING DECISION**.

-   If an Order is cancelled and Seller is not at fault, Seller's
    Platform Charge is refunded.
-   If the Order is cancelled due to Seller's fault, Seller's Platform
    Charge is not refunded.
-   Admin determines the applicable outcome.

### 7.3 Seller Settlement

-   Seller payment eligibility is determined per individual Customer
    Order.
-   When a Customer receives their product and the Order is completed,
    settlement for that Customer Order can begin.
-   Seller does not need to wait for every Customer in the same
    Shipment/Group to receive their products.
-   Seller may receive payment through Bank Transfer, bKash, or Nagad.

**PENDING DECISION:** Exact settlement calculation, settlement schedule,
payment-provider workflow, deductions, reconciliation, and who
initiates/releases the payout.

------------------------------------------------------------------------

## 8. Delivery Charge and Transport Cost

### 8.1 Customer Delivery Charge

-   Customer pays Delivery Charge.
-   Customer may pay Delivery Charge in cash during transport or at
    pickup.
-   The platform should provide an estimated Delivery Charge before
    purchase.
-   Delivery Charge payment status must be tracked separately.
-   Any applicable unpaid Customer-side Charge must be collected in
    cash, recorded, and verified according to the responsible Agent's
    workflow before product handover.

**PENDING DECISION:** Cash payment status vocabulary, verification
details, corrections, and transaction/allocation rules. Which Agent
function is responsible for recording and verifying a Delivery Charge
collected during transport also remains **PENDING DECISION**.

### 8.2 Delivery Charge Estimation and Maximum Limit

-   Admin/platform configures delivery-charge estimation rules.
-   Estimated transport cost depends on product type and quantity; it is
    not an equal split by customer.
-   The platform sets a maximum limit for the Delivery Charge.
-   Customer's Delivery Charge must never exceed that maximum.
-   If transport cannot be arranged within the allowed limit, Agent (as
    platform representative) resolves the issue operationally; no
    separate Delivery Partner role is introduced.
-   No additional amount may be demanded from Customer above the maximum
    limit.

### 8.3 Difference Between Estimated Delivery Charge and Actual Transport Cost

The platform retains the difference between collected Delivery Charge
and Actual Transport Cost as platform revenue when the collected amount
is higher.

Example: - Collected Delivery Charge: BDT 500 - Actual Transport Cost:
BDT 400 - Difference: BDT 100 platform revenue.

If Actual Transport Cost is higher than the amount collected: - Customer
is not charged extra. - Platform bears the excess from its own
revenue/operations.

Example: - Collected Delivery Charge: BDT 500 - Actual Transport Cost:
BDT 550 - Platform bears BDT 50.

Transport Cost Allocation

Transport cost allocation is based on Product Type and Quantity.

The exact calculation formula is PENDING DECISION.

Weight, volume, and handling complexity are not confirmed allocation factors for Pilot V1.

Transport cost allocation is based on Product Type and Quantity.

The exact calculation formula is PENDING DECISION.

Weight, volume, and handling complexity are not confirmed allocation factors for Pilot V1.

------------------------------------------------------------------------

## 9. Agent Network and Fulfillment Workflow

### 9.1 Fulfillment Flow

**Seller → Collection Agent → Local Transport → Destination Agent →
Customer**

-   Seller selects a Collection Agent for the Product Offer.
-   Customer selects a Destination Agent for their Order.
-   Collection Agent receives products from Seller.
-   Collection Agent arranges local transport to send products to
    Destination Agent.
-   Destination Agent receives and stores the products.
-   Customer collects from Destination Agent's Collection Point.

Pilot V1 does not include home delivery.

### 9.2 Seller to Collection Agent Handover

At product handover, the Collection Agent records the quantity received,
visible product and packaging condition, photos, date and time, and any
shortage, damage, or other issue.

For a shortage against a Customer Order, the Collection Agent records
the actual received quantity for that Order and supporting evidence,
including photos and relevant details. The affected Customer Order is
escalated to Admin and remains on hold until Admin decides what
operational action to take. Other unaffected Customer Orders in the same
Shipment continue their normal workflow. Admin's decision and related
operational actions must be recorded in the audit trail.

For visible damage or another issue, the Agent creates an Issue Report
with evidence/photos; the affected product remains on hold pending Admin
review, and Admin determines the next action.

**PENDING DECISION:** Admin's specific resolution for a Seller handover
shortage, the conditions and transition for releasing the affected Order
from hold, and detailed quantity-to-Order mapping.

### 9.3 Seller Delay

-   Seller must hand over products at the specified time.
-   A Grace Period applies.
-   If Seller fails to hand over within the Grace Period, Collection
    Agent reports the delay in the system.
-   If Seller cannot fulfill an Offer after Seller Group Confirmation,
    escalate the affected Offer/Order situation to Admin for review.
-   Admin decides whether to hold the affected Offer/Order, cancel the
    affected Offer/Order, or take another appropriate operational
    action. Granting additional time, where appropriate, is an
    operational decision and is not automatic.
-   Record the Admin decision and related operational actions in the
    audit trail.
-   A problem affecting one Customer Order must not automatically stop
    or cancel other unaffected Customer Orders in the same Shipment.
-   If cancellation is approved due to Seller failure, Customer receives
    any applicable remedy under the future Refund policy; applicable
    Seller Penalty may apply. Refund processing is a future feature.
-   Repeated Seller failures may lead to warnings or restrictions.

**PENDING DECISION:** Exact Grace Period duration, warning thresholds,
penalty amounts, and the status names/transitions for Admin holds,
cancellations, and other operational actions. Any Refund eligibility,
amount, or processing remains subject to the future Refund Policy and
**PENDING DECISION**.

### 9.4 Shipment Creation and Agent-to-Agent Transport

Collection Agent creates a Shipment record when sending products to
Destination Agent.

Shipment record includes: - Shipment ID - Destination Agent -
Product/Offer reference - Total quantity - Product photos - Transport
handover date and time - Related Customer Orders

Shipment grouping rule: - Shipment grouping is based on **Product
Offer + Destination Agent**. - All Customer Orders under the same
Product Offer going to the same Destination Agent are grouped into one
Shipment. - This rule is the same for Individual Purchase and Group
Buying. Purchase type must not create separate shipments. - Different
Destination Agents require separate Shipments. - Within one Shipment,
each Customer's Order and product allocation must remain separately
identifiable.

### 9.5 Destination Agent Receiving

When Destination Agent receives a Shipment, the Agent records: -
Quantity received - Visible condition and packaging - Product photos -
Receiving date and time - Shortage/damage/other issue report

Destination Agent confirms each Customer Order as received separately in
the system, even though multiple Orders may belong to the same Shipment.

If an issue affects one Customer's product: - Only the affected Customer
Order is put on hold/disputed. - Other Customer Orders in the same
Shipment continue normally. - The entire Shipment is not automatically
blocked.

### 9.6 Customer Pickup Notification

After Destination Agent confirms receipt, Customer receives SMS/App
Notification containing: - Order ID - Confirmation that product is ready
for pickup - Destination Agent Collection Point address - Pickup
Deadline

### 9.7 Pickup Deadline

-   Each Customer Order has a Pickup Deadline.
-   If Customer does not collect by the deadline, Agent sends a
    reminder.
-   If Customer still does not collect, Agent escalates the case to
    Admin.
-   Order is not automatically cancelled solely because the Pickup
    Deadline passes.
-   Admin decides the next action.

**PENDING DECISION:** Exact Pickup Deadline duration, reminder schedule,
storage-fee policy (if any), and handling of perishable goods.

### 9.8 Customer Product Handover

At pickup: 1. Customer provides Order ID. 2. Agent identifies the Order.
3. Customer inspects the product's quantity and visible condition. 4. If
there is a problem, Customer may create a Dispute before OTP
confirmation. 5. If satisfied, Customer provides OTP. 6. Agent verifies
OTP. 7. System records product handover and completes the Order,
provided all required payments are verified.

------------------------------------------------------------------------

## 10. Dispute, Damage, and Responsibility

### 10.1 Customer Dispute

-   Customer can create a Dispute at the Destination Agent point before
    OTP handover confirmation.
-   Customer can provide photos and a description of the issue.
-   Disputed Order is not marked Completed.
-   Product remains on hold at the Agent Collection Point while Admin
    reviews the Dispute.
-   Admin reviews evidence and decides the next action under the
    applicable policy. Refund processing is a future feature; eligibility
    and remedy details remain **PENDING DECISION**.
-   Exact remedies depend on the issue and responsibility.

### 10.2 Seller Fault

If Seller supplies wrong quantity, short quantity, faulty product, or
poor-quality product and the issue is proven:

- The previously specified Customer refund is retained for future design
  and is not a Pilot V1 workflow.
- Seller bears the financial responsibility.
- Additional Seller penalty/compensation may apply.
- Exact penalty calculation is `PENDING DECISION`.

### 10.3 Transport Damage

To determine where damage occurred, Admin reviews: -
Seller-to-Collection-Agent handover photos and report. -
Shipment/transport records and photos. - Destination Agent receiving
photos and report.

If damage is proven to have resulted from the Collection Agent's
transport arrangement, platform/Agent responsibility is assessed and the
applicable Customer remedy is determined. Refund processing is a future
feature.

Normal unavoidable minor transport wear/damage is not automatically
treated as Agent fault. Major or disputed transport damage is reviewed
by Admin.

**PENDING DECISION:** Define the boundary between acceptable unavoidable
transport wear and compensable damage, and define who bears the
financial cost in each transport-damage scenario.

### 10.4 Destination Agent Storage Negligence

If product is received in good condition but becomes damaged due to
Destination Agent negligence or improper storage: - Platform is
accountable to the Customer. - Admin investigates internally and may
take action against the Agent. Refund/remedy handling is a future
feature; eligibility and execution remain **PENDING DECISION**.

### 10.5 Full Refund When Seller Fails

Refund processing is a future feature. The previously specified
full-refund components for Seller failure are retained for future
design, but refund eligibility, amount, and execution remain **PENDING
DECISION**.

### 10.6 Shipment With Partial Damage

If a Shipment contains products for multiple Customers and only one
Customer's product is damaged:

- Only the affected Customer Order is disputed/held.
- Other Customer Orders continue normally.
- Admin reviews the affected Order.

If a Seller handover shortage affects only one Customer Order, record
the actual received quantity and supporting evidence for that Order,
escalate it to Admin, and keep it on hold until Admin decides the
operational action. Other unaffected Customer Orders continue normally
and are not automatically stopped or cancelled. Record Admin's decision
and related operational actions in the audit trail.

------------------------------------------------------------------------

## 11. Cancellation Rules

### 11.1 Customer Cancellation

Before Seller Group Confirmation, Customer may cancel. After Seller
Group Confirmation, ordinary Customer cancellation is not allowed.
After the Collection Agent has collected the product, cancellation is
generally not allowed; exceptional cases go to Admin.

Customer payment is not required at Seat Booking. Refund processing is
a future feature; any refund for a later cancellation or exception,
including the previously stated Product Price refund, requires an
approved future policy and remains **PENDING DECISION**.

### 11.2 Seller Cancellation

-   After Seller Group Confirmation, Seller cannot directly cancel.
-   Escalate Seller inability to fulfill to Admin. Seller seeking
    cancellation must submit a Cancellation Request; Seller cannot
    cancel independently.
-   Admin decides whether to hold the affected Offer/Order, cancel the
    affected Offer/Order, or take another appropriate operational
    action.
-   Record the Admin decision and related operational actions in the
    audit trail.
-   A problem affecting one Customer Order must not automatically stop
    or cancel other unaffected Customer Orders in the same Shipment.
-   If approved due to Seller failure, the case may be eligible under the
    future Refund policy and Seller penalty rules. Refund processing is a
    future feature; eligibility, amount, and execution remain **PENDING
    DECISION**.
-   Under the future Refund policy, Seller Platform Charge refund
    treatment depends on fault:
    -   Seller not at fault: refund Seller Platform Charge.
    -   Seller at fault: Seller Platform Charge is not refundable under
        the previously stated policy.
    Refund processing and the policy's implementation remain
    **PENDING DECISION**.

**PENDING DECISION:** Detailed cancellation outcomes for each
fulfillment stage, including after Collection Agent receipt, during
transport, after Destination Agent receipt, and after a Customer
Dispute.

------------------------------------------------------------------------

## 12. Ratings and Internal Performance

-   Customer can rate/review Seller after receiving the product.
-   Seller rating uses 1--5 stars and may cover product
    quality/service/delivery experience.
-   Customer does not rate Agents.
-   Platform monitors Agent performance internally using operational
    indicators such as:
    -   Timely product receipt and handover
    -   Accuracy of receiving and handover records
    -   Payment record accuracy
    -   Inspection/report compliance
    -   Complaints and disputes
    -   Operational compliance

**PENDING DECISION:** Exact Seller review form, review eligibility
window, moderation rules, and whether ratings are per Seller, per Offer,
or both.

------------------------------------------------------------------------

## 13. Pilot V1 Scope

### 13.1 Included in Pilot V1

-   Customer registration with mobile OTP.
-   Seller registration, required information, and Admin approval.
-   Agent and Admin operational management.
-   Seller Product Offer creation.
-   Individual Purchase and Group Buying using a shared Seat/Offer
    model.
-   Multiple Seats per Customer.
-   Offer Closing Date and Payment Deadline (the Payment Deadline's
    purpose under pickup payment remains **PENDING DECISION**).
-   Seller Group Confirmation of active Seat Bookings regardless of
    payment status.
-   Stock reservation and release.
-   Customer Platform Charge and Seller Platform Charge records.
-   Customer cash payment of Product Price and Customer Platform Charge
    at pickup, and cash payment of Delivery Charge during transport or
    at pickup. Applicable unpaid Customer-side Charges are recorded and
    verified before handover.
-   Delivery Charge estimation, payment tracking, and maximum limit.
-   Seller-to-Collection-Agent handover records.
-   Seller handover shortage reporting, affected-Order hold, Admin review,
    and audit recording.
-   Agent-to-Agent Shipment records.
-   Destination Agent receiving records.
-   Customer pickup notification and deadline tracking.
-   Customer pickup with Order ID and OTP.
-   Customer Disputes and Admin review.
-   Seller cancellation and penalty decisions, subject to unresolved
    lifecycle details. After-confirmation Seller inability to fulfill
    is escalated to Admin, whose options include holding or cancelling
    the affected Offer/Order or taking another appropriate operational
    action.
-   Per-Customer Order tracking within shared Shipments.
-   Seller ratings/reviews.
-   Admin operational dashboard/reporting needed for the above
    workflows.

### 13.2 Not Included in Pilot V1 / Future Scope

-   Reseller role or reseller business layer --- rejected.
-   Seat transfer --- rejected.
-   Separate Delivery Partner role --- rejected.
-   Home delivery --- future feature; Pilot V1 is Agent-point pickup.
-   Customer Product Request feature --- planned for V2.
-   Perishable products such as fish, meat, milk, and fresh vegetables
    --- future scope requiring special handling rules.
-   AI features inside the marketplace --- not part of Pilot V1.
-   Online Payment --- not part of Pilot V1; it may be considered in a
    future phase. No provider integration or verification workflow is
    included in this design.
-   React Native mobile application --- planned later; initial frontend
    is web.
-   Refund processing --- future feature; refund records and policies
    remain part of the design roadmap, with eligibility, calculations,
    methods, and timing **PENDING DECISION**.

### 13.3 Initial Product Categories

Pilot V1 is intended to start with essential grocery/non-perishable
products, such as: - Rice - Lentils - Oil - Flour - Potato - Onion -
Other essential grocery products

**PENDING DECISION:** Final Pilot V1 category list and product-specific
quality/packaging standards.

------------------------------------------------------------------------

## 14. Technology Direction (Planning Baseline)

The intended stack is: - Backend: Node.js - Database: PostgreSQL - Web
frontend: Next.js - Future mobile app: React Native, using the same
backend API

A modular monolith is a recommended starting architecture for Pilot V1,
rather than microservices. This is a technical recommendation, not a
final approved architecture.

The backend API should be independent of the web frontend so a React
Native app can be added later.

External services such as notifications and media storage should be
isolated behind replaceable integrations/adapters where practical.
Online Payment is outside Pilot V1 and may be considered in a future
phase; its provider integration and verification workflow are not
designed here.

**PENDING DECISION:** Final architecture, module boundaries, API
conventions, hosting, SMS provider, file/media storage, authentication
strategy, and deployment approach. Online Payment is outside Pilot V1;
its future consideration and design are not part of this baseline.

------------------------------------------------------------------------

## 15. Rejected Features and Rules

The following must not be reintroduced unless the product owner
explicitly changes the decision:

1.  Reseller role or reseller layer.
2.  Seat transfer.
3.  Separate Delivery Partner role in Pilot V1.
4.  Direct-to-customer Delivery Partner handoff in Pilot V1; fulfillment
    uses Agent-to-Agent transport and Customer pickup.
5.  Equal transport-cost split among Customers.
6.  Delivery Charge above the Admin-defined maximum limit.
7.  Agent ratings/reviews.
8.  Mandatory Customer NID.
9.  A hard system maximum storage-capacity cap for Agents.
10. Treating Individual Purchase and Group Buying as separate shipment
    types when Product Offer and Destination Agent are the same.
11. Automatic cancellation solely because Customer misses Pickup
    Deadline; the case is escalated to Admin.
12. Treating Minimum Seats as a mandatory condition for Seller Group
    Confirmation.

------------------------------------------------------------------------

## 16. Consolidated Pending Decisions

The following items remain unresolved or need precise operational
values. Do not invent values or implement assumptions.

### Product and Offer

-   Exact rules for editing an Offer after the first Seat is booked.
-   Whether Seller may change price, stock, quantity per Seat, or
    deadlines after bookings begin.
-   Exact validation for Available Stock versus Maximum Seats.
-   Final category list and product-specific standards.

### Payments and Finance

-   Purpose and effect of Payment Deadline under the confirmed
    pickup-payment flow.
-   Customer cash-payment transaction/allocation structure and
    verification workflow.
-   Online Payment is excluded from Pilot V1; whether to consider it in a
    future phase is outside this design baseline.
-   Refund processing times and supported refund methods.
-   Seller settlement schedule, calculation, reconciliation, and payout
    workflow.
-   Exact accounting ledger and fund flow between Destination Agent,
    transport, Collection Agent, platform, and Seller.
-   Exact calculation of the fixed per-Seat Platform Charge amounts.
-   Whether any platform charges are subject to tax/withholding and how
    this is handled.
-   Exact transport-cost allocation formula using product type and
    quantity.
-   Delivery Charge estimation methodology and how Admin configures
    maximum limits.

### Seller Operations

-   Grace Period duration.
-   Seller warning/restriction thresholds.
-   Seller penalty and compensation calculation.
-   Exact Seller fault evidence and appeal process.
-   Exact handling if Seller provides only part of the required stock.

### Agent and Logistics

-   Agent onboarding/contract details.
-   Agent working-hour and availability rules in detail.
-   Exact Shipment dispatch/arrival deadlines.
-   Transport damage responsibility boundary and cost allocation.
-   Agent cash custody, reconciliation, and remittance procedure.
-   Exact process for handling lost shipments.
-   Pickup Deadline duration and reminder schedule.
-   Whether storage fees or disposal rules ever apply to uncollected
    goods.
-   Detailed process when selected Agent becomes unavailable after
    confirmation.

### Customer and Disputes

-   Exact order of inspection, payment, OTP, and completion when
    Delivery Charge is paid at pickup.
-   Whether packaging may be opened for inspection and under what
    conditions.
-   Exact dispute categories, evidence requirements, review SLA, and
    resolution matrix.
-   Exact replacement policy and availability handling.
-   Detailed cancellation/refund outcomes at each fulfillment stage.
-   Customer no-show escalation outcomes after Admin review.

### Ratings and Notifications

-   Seller review eligibility, format, moderation, and visibility.
-   SMS/App notification provider and required notification templates.
-   Whether email notifications are needed.

### Technical Planning

-   Final architecture and module boundaries.
-   API versioning and error conventions.
-   Authentication/authorization details.
-   Hosting, deployment, CI/CD, monitoring, backups, and security
    controls.
-   Media/file storage and access policy.
-   The audit/permission model beyond the confirmed requirement to record
    Admin decisions and related operational actions for
    after-confirmation Seller inability to fulfill.

------------------------------------------------------------------------

## 17. Instructions for AI Coding Agents

When using this specification:

1.  Treat confirmed decisions in this document as the business source of
    truth.
2.  Do not add Reseller, Seat Transfer, or a separate Delivery Partner
    role.
3.  Do not silently convert a `PENDING DECISION` into an implementation
    rule.
4.  Do not invent fee amounts, deadlines, penalty amounts, thresholds,
    or refund timelines.
5.  Do not start implementation until the product owner approves the
    architecture and the relevant business rules.
6.  Before coding, produce:
    -   Requirements traceability matrix.
    -   Business workflow diagrams.
    -   Role/permission matrix.
    -   Order and payment state-transition diagrams.
    -   Shipment and Agent handover state-transition diagrams.
    -   ERD/database design proposal.
    -   API/module design proposal.
7.  For each proposed design choice, identify whether it is:
    -   Directly required by a confirmed business rule.
    -   A technical recommendation.
    -   A pending business decision.
8.  Work in small, reviewable steps. Do not make broad unapproved
    changes.
9.  Add tests for each approved business rule and state transition.
10. Ask only necessary, genuinely unresolved questions. Do not repeat
    questions already answered in this document.

------------------------------------------------------------------------

## 18. Approval Status

This document is a consolidated record of decisions made in
conversation. It is intended for product-owner review before it is
treated as an approved implementation baseline.

**Product Owner Approval:** `PENDING`\
**Architecture Approval:** `PENDING`\
**Implementation Authorization:** `PENDING`
