# Business Workflows — Pilot V1

**Source of truth:** [BUSINESS_SPECIFICATION.md](./BUSINESS_SPECIFICATION.md)
**Scope:** Pilot V1 business workflows only. This document does not define a database schema or authorize implementation.

## How to read this document

- **CONFIRMED BUSINESS RULE** means the behavior is stated in `BUSINESS_SPECIFICATION.md`.
- **PENDING DECISION** means the specification leaves the behavior unresolved. Do not infer a rule.
- **Technical recommendation** is not a business rule. No new technical recommendations are made here.
- A sequence describes only confirmed steps. It is not a complete state machine unless the specification explicitly defines one.

## 1. Seller Registration and Approval

**Participants:** Seller, Admin.

**Purpose:** Ensure a Seller is approved before publishing or selling offers.

**Confirmed business rules**

1. Seller registration requires NID, mobile number, and business information.
2. Admin approval is required.
3. A Seller cannot publish or sell before Admin approval.
4. Direct Seller and Direct Supplier are the same role.

**PENDING DECISION**

- Seller registration statuses and transitions, including rejection, resubmission, suspension, or later changes to submitted information.
- Exact verification process and the information included in Business Information.
- Seller cancellation or withdrawal of a registration.

## 2. Product Offer Creation

**Participants:** Approved Seller, Customer, Admin; Collection Agent is selected for the offer.

**Purpose:** Make a Seller's product available for individual purchase or Group Buying through the shared Offer/Seat model.

**Confirmed business rules**

1. Seller creates a Product Offer. Seller selects a Collection Agent for that Offer.
2. An Offer includes at least: Product Image, Product Name, Product Description, Unit, Quantity per Seat, Price per Seat, Minimum Seats, Maximum Seats, Offer Closing Date, Payment Deadline, Product Handover Time, Available Stock, and Selected Collection Agent.
3. Individual Purchase and Group Buying use the same Offer and Seat model.
4. Minimum Seats is a target, not a mandatory condition for Seller Group Confirmation. Minimum Seats may be 1.
5. Maximum Seats and Available Stock must be respected.
6. Offer Closing Date stops new Seat Bookings after the deadline. Payment Deadline is a separate Offer field; its purpose and effect under the pickup-payment flow are **PENDING DECISION**.
7. If Offer Closing Date passes without Seller Group Confirmation, the system cancels the Offer and its active Seat Bookings and returns reserved stock. Refund processing is a future feature; eligibility and execution remain **PENDING DECISION**.

**PENDING DECISION**

- Offer status names and the initial state from creation through availability to Customers.
- Whether an Offer can be edited after a Seat is booked, including changes to price, stock, Quantity per Seat, deadlines, or Collection Agent.
- Exact validation between Available Stock and Maximum Seats.
- Exact refund timing and whether automatic refunds are supported for every payment method.
- Offer-cancellation behavior outside the specified expiry case.

## 3. Individual Purchase

**Participants:** Customer, Seller, Collection Agent, Destination Agent, Admin.

**Purpose:** Allow a Customer to purchase one or more Seats without requiring a separate fulfillment model from Group Buying.

**Confirmed business rules**

1. Individual Purchase is represented by one or more Seats under an Offer.
2. A Customer may book multiple Seats. A Minimum Seats value of 1 allows a Customer to purchase alone.
3. The same Offer, Seat, Order, payment, and fulfillment rules apply to Individual Purchase and Group Buying.
4. Shipment grouping does not distinguish purchase type: Customer Orders under the same Product Offer and going to the same Destination Agent are grouped into one Shipment.
5. Customer selects a Destination Agent for pickup at order/booking time. Product Price and Customer Platform Charge are paid in cash at pickup; Delivery Charge may be paid in cash during transport or at pickup. Payment timing does not affect Seller Group Confirmation.
6. If no suitable Destination Agent is available, the order is not accepted.

**PENDING DECISION**

- The exact moment an Individual Purchase becomes an Order.
- The complete Order status lifecycle.
- Any Individual Purchase cancellation cases beyond the confirmed general cancellation policy.

## 4. Group Buying

**Participants:** Customers, Seller, Collection Agent, Destination Agent, Admin.

**Purpose:** Let multiple Customers participate in an Offer under the same Seat and fulfillment model used for Individual Purchase.

**Confirmed business rules**

1. Multiple Customers may book Seats under the same Offer.
2. A Customer may book multiple Seats.
3. Group Buying does not have a separate fulfillment or shipment model.
4. Seller may Group Confirm before Offer Closing Date or Payment Deadline and may do so even if Minimum Seats has not been reached.
5. Seller Group Confirmation does not depend on whether a Seat has already been paid.
6. Active Seat Bookings may be included in Seller Group Confirmation without booking-time payment. Confirmation stops new Seat Booking and confirms the included active bookings for fulfillment.
7. After Seller Group Confirmation, ordinary Customer cancellation is not allowed.

**PENDING DECISION**

- Formal Group lifecycle and status names.
- The purpose and effect of Payment Deadline under the confirmed pickup-payment flow.
- What happens if an Offer reaches its closing deadline without confirmation is specified as Offer expiry; other Seller non-confirmation cases are not.
- Any group-specific behavior beyond the shared Offer/Seat/Order model.

**Out of scope:** Seat transfer is rejected and must not be added to Pilot V1.

## 5. Seat Booking and Payment

**Participants:** Customer, Seller, the responsible Agent, Admin.

**Purpose:** Reserve Offer stock for a Customer without booking-time payment. Product Price and Customer Platform Charge are paid in cash at pickup; Delivery Charge may be paid in cash during transport or at pickup.

**Confirmed business rules**

1. Booking a Seat immediately reserves its corresponding stock.
2. Product Price and Customer Platform Charge are paid together. Customer Platform Charge is fixed per Seat and applies equally to Individual Purchase and Group Buying.
3. The Customer pays these charges in cash when collecting the product from the Destination Agent's Collection Point.
4. Booking immediately reserves stock independently of payment status. Seller Group Confirmation does not depend on whether payment has already occurred.
5. The responsible Agent records each cash payment in the system and follows the applicable workflow to verify it before the corresponding handover is completed. The Customer receives a Digital Receipt for the recorded pickup payment.
6. Customer sees an estimated Delivery Charge before purchase. Admin defines the estimation rules and maximum charge limit. Customer must never pay more than that maximum.
7. Delivery Charge is tracked separately. Required Customer-side amounts must be completed and verified before product handover.
8. Customer may pay Delivery Charge in cash during transport or at pickup. Any applicable unpaid Customer-side Charge must be collected in cash, recorded, and verified before product handover.
9. Actual transport cost is compared with collected Delivery Charge: if actual cost is higher, the Platform bears the excess and Customer is not charged extra; if actual cost is lower, the difference remains Platform revenue.
10. Seller Platform Charge is separate from Customer charges, fixed per Seat, and paid by Seller at product handover to the Collection Agent. Handover is not complete until this charge is confirmed. Seller receives a Digital Receipt containing the Amount, Payment Method, Transaction ID (if applicable), Date and Time, and related Offer/Order ID.

**PENDING DECISION**

- The purpose and effect of Payment Deadline under the confirmed pickup-payment flow.
- Cash payment status vocabulary, Agent verification steps, correction handling, allocation rules, and transaction grouping.
- Which Agent function records and verifies a Customer Delivery Charge collected during transport.
- Exact Customer and Seller Platform Charge amounts.
- Exact Delivery Charge calculation formula and configured maximum amount(s).
- Exact sequence at pickup when inspection, outstanding Delivery Charge payment, OTP, and completion all apply.
- The precise Agent recording and verification workflow for Seller Platform Charge.

## 6. Seller Group Confirmation

**Participants:** Seller, Customer, Admin.

**Purpose:** Close Seat Booking and confirm eligible active bookings for fulfillment, independently of payment status.

**Confirmed business rules**

1. Seller may Group Confirm before either Offer Closing Date or Payment Deadline.
2. Minimum Seats is not a required threshold.
3. Seller Group Confirmation does not depend on whether a Seat has already been paid.
4. Active Seat Bookings may be included without booking-time payment. Confirmation stops new Seat Booking and confirms the included active bookings for fulfillment.
5. Ordinary Customer cancellation is not allowed after confirmation.
6. Seller cannot independently cancel a confirmed Group/Order; Seller submits a Cancellation Request to Admin.

**PENDING DECISION**

- The purpose and effect of Payment Deadline under the pickup-payment flow.
- Exact Seller action and system status representing confirmation.
- Exact status names/transitions and stage-specific lifecycle handling
  for Admin holds, cancellations, and other operational actions.

## 7. Seller-to-Collection-Agent Handover

**Participants:** Seller, Collection Agent, Admin.

**Purpose:** Receive Seller products at the Collection Agent's point and verify the handover.

**Confirmed business rules**

1. Seller hands products to the Collection Agent selected for the Offer, at the specified handover time.
2. Collection Agent records quantity received, visible product condition, packaging condition, photos, date/time, and any issue. For a shortage, the actual received quantity is recorded for the affected Customer Order.
3. Seller pays Seller Platform Charge in cash to the Collection Agent at Seller-to-Collection-Agent handover. The Agent records and verifies the payment according to the applicable workflow; handover is not complete until it is confirmed. Seller receives a Digital Receipt containing the Amount, Payment Method, Transaction ID (if applicable), Date and Time, and related Offer/Order ID.
4. For a Seller handover shortage, Collection Agent creates an Issue Report linked to the affected Customer Order and handover, records the actual received quantity and supporting photos/details, and escalates the affected Order to Admin. Fulfillment of that Order remains on hold until Admin decides the operational action. Other unaffected Customer Orders in the same Shipment continue their normal workflow. For visible damage or another issue, Agent creates an Issue Report with evidence/photos and the affected product is put on hold pending Admin review.
5. If Seller misses the handover time beyond the Grace Period, Agent reports the delay. If Seller cannot fulfill after Seller Group Confirmation, escalate the affected Offer/Order situation to Admin for review.
6. Admin decides whether to hold the affected Offer/Order, cancel the affected Offer/Order, or take another appropriate operational action. Record the Admin decision and related operational actions in the audit trail.
7. A problem affecting one Customer Order must not automatically stop or cancel other unaffected Customer Orders in the same Shipment.
8. Any Refund requirement is handled under the future Refund Policy. Refund eligibility, amount, and processing remain **PENDING DECISION**; applicable Seller Penalty rules may apply.

**PENDING DECISION**

- Grace Period duration, warning thresholds, and penalty amounts.
- Partial-stock allocation across Customer Orders and any resulting
  cancellation, replacement, refund, penalty, or financial adjustment.
  The shortage recording, escalation, hold, and audit requirements are
  confirmed above; no automatic outcome is defined.
- Exact Seller-fault evidence and appeal process.
- Exact Agent recording and verification workflow for Seller Platform Charge.
- Handover status names and how an Issue Report is resolved.
- Status names/transitions and detailed lifecycle handling for Admin
  decisions after Seller inability to fulfill.
- Admin's specific resolution after a Seller handover shortage and the
  conditions for releasing the affected Order from hold.

## 8. Agent-to-Agent Shipment

**Participants:** Collection Agent, Destination Agent, Admin; local transport is arranged by the Collection Agent.

**Purpose:** Move collected products between Agent points for Customer pickup.

**Confirmed business rules**

1. Collection Agent arranges local transport to send products to the Destination Agent.
2. Collection Agent creates a Shipment record when sending products.
3. Shipment record includes Shipment ID, Destination Agent, Product/Offer reference, total quantity, product photos, transport handover date/time, and related Customer Orders.
4. Shipment grouping is by Product Offer + Destination Agent. All Customer Orders for the same Offer going to the same Destination Agent are grouped into one Shipment; different Destination Agents require separate Shipments.
5. Each Customer Order and its product allocation remain separately identifiable within a Shipment.
6. Individual Purchase and Group Buying do not create separate Shipments.

**Confirmed business rules**

- Transport cost allocation is based on Product Type and Quantity. The exact calculation formula is PENDING DECISION.
- If actual transport cost is higher than collected Delivery Charge, the Platform bears the excess and Customer is not charged more.
- If actual transport cost is lower than collected Delivery Charge, the difference remains Platform revenue.

**PENDING DECISION**

- Exact transport-cost allocation formula using Product Type and Quantity.
- Shipment status names, dispatch/arrival deadlines, and lost-shipment process.
- Transport-damage responsibility boundaries and cost allocation.
- Agent cash custody and transport-cost reconciliation.
- Which Agent function records and verifies Customer Delivery Charge cash collected during transport.

## 9. Destination Agent Receiving

**Participants:** Destination Agent, Collection Agent, Admin.

**Purpose:** Verify incoming product and make each Customer Order available for pickup.

**Confirmed business rules**

1. Destination Agent records quantity received, visible condition and packaging, photos, receiving date/time, and any shortage, damage, or other issue.
2. Destination Agent confirms receipt separately for each Customer Order, even if Orders share a Shipment.
3. If an issue affects one Customer's product, only that Order is put on hold/disputed. Other Orders in the Shipment continue; the entire Shipment is not automatically blocked.
4. After receipt is confirmed, Customer receives SMS/App Notification with Order ID, pickup-ready confirmation, Collection Point address, and Pickup Deadline.

**PENDING DECISION**

- Receiving and Shipment status names.
- What happens if Destination Agent is unavailable after confirmation.
- Exact process for resolving receipt issues and confirming that an affected Order is released from hold.

## 10. Customer Pickup

**Participants:** Customer, Destination Agent, Admin.

**Purpose:** Verify Customer identity/order, allow inspection, collect outstanding required payment, and record product handover.

**Confirmed business rules**

1. Customer collects from the selected Destination Agent's fixed Collection Point; Pilot V1 has no home delivery.
2. At pickup, Customer provides Order ID; Agent identifies the Order; Customer inspects quantity and visible condition.
3. Customer may create a Dispute before OTP confirmation if there is a problem.
4. If satisfied, Customer provides OTP and Agent verifies it.
5. Handover completes the Order only if all required payments are verified.
6. Customer pays Product Price and Customer Platform Charge in cash at pickup. Customer may pay Delivery Charge in cash during transport or at pickup. Any applicable unpaid Customer-side Charge must be collected, recorded, and verified according to the responsible Agent's workflow before handover.
7. Each Order has a Pickup Deadline. If Customer does not collect by then, Agent reminds and then escalates to Admin; the Order is not automatically cancelled solely for missing the deadline.

**PENDING DECISION**

- Exact order of inspection, payment, OTP, and completion when Delivery Charge is paid at pickup.
- Whether packaging may be opened during inspection.
- Pickup Deadline duration, reminder schedule, storage fees (if any), and perishable-product handling.
- Outcomes after Admin reviews an overdue pickup.

## 11. Dispute and Refund

**Participants:** Customer, Destination Agent, Admin; Seller or Agent may be involved depending on cause.

**Purpose:** Hold an affected Order for review and determine a remedy where a product or fulfillment issue is reported.

Refund processing is a future feature. Refund policy statements retained in the business specification are future-design inputs, not a Pilot V1 refund workflow; eligibility, amount, linkage, methods, and timing remain **PENDING DECISION**.

**Confirmed business rules**

1. Customer may raise a Dispute at Destination Agent point before OTP handover confirmation, with a description and photos.
2. A disputed Order is not Completed; product remains on hold while Admin reviews.
3. Admin reviews evidence and decides the next action. Refund processing is future scope; other remedies remain subject to the applicable approved policy.
4. A dispute affecting one Customer Order does not automatically block other Orders in the same Shipment.
5. If Seller cannot fulfill after Seller Group Confirmation, the affected Offer/Order situation is escalated to Admin. Admin may hold or cancel the affected Offer/Order, or take another appropriate operational action; the decision and related actions are recorded in the audit trail. A problem affecting one Customer Order does not automatically stop or cancel other unaffected Orders in the same Shipment. Any Refund requirement is handled under the future Refund Policy; eligibility, amount, and processing remain **PENDING DECISION**.
6. If Destination Agent negligence damages a product after good-condition receipt, platform is accountable to Customer; Admin investigates internally.
7. Admin reviews transport evidence to determine where damage occurred. Normal unavoidable minor transport wear is not automatically Agent fault.

**PENDING DECISION**

- Dispute status names, categories, evidence requirements, review SLA, and resolution matrix.
- Definition of acceptable transport wear versus compensable damage and allocation of financial responsibility.
- Replacement policy and availability handling.
- Detailed cancellation/refund outcomes at each fulfillment stage.
- Refund is future scope. Refund eligibility, amount, payment linkage, execution timing, supported methods, and status lifecycle remain **PENDING DECISION**.

## 12. Seller Settlement

**Participants:** Seller, Admin/Platform Operations, settlement/payout provider.

**Purpose:** Settle Seller proceeds after the corresponding Customer Order is completed.

**Confirmed business rules**

1. Settlement eligibility is determined per individual Customer Order.
2. Settlement for an Order can begin when Customer receives the product and that Order is Completed.
3. Seller does not need to wait for every Customer in the same Shipment/Group to receive their products.
4. Seller may receive payment through Bank Transfer, bKash, or Nagad.

**PENDING DECISION**

- Settlement calculation, schedule, deductions, reconciliation, and who initiates/releases payout.
- Exact accounting ledger and fund flow among Agent points, local transport, platform, and Seller.
- Tax/withholding treatment of platform charges.

## Cross-workflow rules and exclusions

- No Reseller role or reseller business layer.
- No Seat Transfer.
- No separate Delivery Partner role. Collection Agent arranges local transport between Agent points.
- No home delivery in Pilot V1; Customer pickup is from a Destination Agent Collection Point.
- Online Payment is excluded from Pilot V1 and may be considered in a future phase; no provider integration or verification workflow is designed here.
- Customer Product Requests, perishable products, AI features inside the marketplace, and the React Native app are outside Pilot V1 as stated in the source specification.
- Agent ratings/reviews are not required; Agent performance is monitored internally.
- No maximum Agent storage capacity is enforced by the system; the platform must ensure Agents are adequately equipped.
- Refund processing is a future feature retained in the design; it is not part of the confirmed Pilot V1 payment-at-pickup workflow.
