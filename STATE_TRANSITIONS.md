# State Transitions — Pilot V1

**Source of truth:** [BUSINESS_SPECIFICATION.md](./BUSINESS_SPECIFICATION.md)
**Scope:** Business events and known lifecycle outcomes. This document is not a database schema, status-enum proposal, or implementation specification.

## Transition notation

- **CONFIRMED** identifies transitions or outcomes stated in the source specification.
- **PENDING DECISION** identifies missing states, triggers, actors, or outcomes.
- Words such as *Booked*, *Paid*, *Confirmed*, *Cancelled*, *Completed*, *Disputed*, *Received*, and *verified* are used where the source uses them. They are not a finalized exhaustive set of status values.
- A “technical recommendation” is separate from business rules. No new technical recommendations or state names are introduced here.

## 1. Offer Status

| From / condition | Trigger and actor | Confirmed outcome | Notes |
|---|---|---|---|
| Offer is created | Approved Seller creates the Product Offer | Offer details include the required product, Seat, stock, deadline, and Collection Agent information | Initial status and when it becomes available to Customers are **PENDING DECISION**. |
| Seat Booking is available | Offer Closing Date has not passed and Seller has not Group Confirmed | Customer may book subject to Maximum Seats and Available Stock | The exact status label is not defined. |
| Not yet Seller Group Confirmed | Seller Group Confirms, even before either deadline | New Seat Booking stops; active Seat Bookings may be included and confirmed for fulfillment regardless of payment status | Minimum Seats is not a required threshold. |
| Not Seller Group Confirmed | Offer Closing Date passes | System cancels the Offer and its active Seat Bookings; reserved stock is released | Refund processing is a future feature; eligibility and execution are **PENDING DECISION**. |
| Seller Group Confirmed | Seller requests cancellation | Seller cannot cancel independently; Seller submits a Cancellation Request to Admin | For Seller inability to fulfill, see the following row for the confirmed Admin decision options. Exact status transitions remain **PENDING DECISION**. |
| Seller Group Confirmed | Seller cannot fulfill the Offer | Escalate the affected Offer/Order situation to Admin. Admin decides whether to hold or cancel the affected Offer/Order, or take another appropriate operational action; record the decision and related actions in the audit trail. | A problem affecting one Customer Order must not automatically stop or cancel other unaffected Customer Orders in the same Shipment. Refund requirements follow the future Refund Policy; eligibility, amount, and processing are **PENDING DECISION**. |

**PENDING DECISION:** Complete Offer status vocabulary; initial/published/available states; edit, pause, withdrawal, and cancellation transitions beyond the confirmed expiry and post-confirmation request cases.

## 2. Seat Status

| From / condition | Trigger and actor | Confirmed outcome | Notes |
|---|---|---|---|
| Available stock within Offer limits | Customer books one or more Seats | Seat is booked and corresponding stock is immediately reserved | Exact Seat status label is not finalized. |
| Active booking, no payment made at booking | Seller Group Confirms | Active booking may be included and confirmed for fulfillment regardless of whether payment has already occurred | Payment status is not a confirmation condition. |
| Active booking | Payment Deadline passes | No booking-time payment is required; any effect of the Payment Deadline on the booking is **PENDING DECISION** | Do not cancel solely because payment was not made at booking. |
| Active booking, Offer not confirmed | Offer Closing Date passes | Seat Booking is cancelled and reserved stock is released | Refund processing is a future feature; any future eligibility is **PENDING DECISION**. |
| Before Seller Group Confirmation | Customer cancels | Customer may cancel; reserved stock is released under the applicable cancellation handling | Refund processing is future scope; eligibility and payment-specific handling remain **PENDING DECISION**. |
| After Seller Group Confirmation | Customer requests ordinary cancellation | Ordinary Customer cancellation is not allowed | Exceptional Admin-reviewed cases and stage-specific outcomes are **PENDING DECISION**. |

**PENDING DECISION:** Full Seat lifecycle and exact status names; Seat handling for partial/failed payments; whether any Seat can be changed after booking; exact consequences of Seller cancellation requests. Seat Transfer is rejected and must not be represented as an approved transition.

## 3. Payment Status

Payment status is tracked for distinct charges; the source does not define one complete status model. Pilot V1 is cash-only. Product Price and Customer Platform Charge are paid together at pickup; Delivery Charge may be paid in cash during transport or at pickup. Required Customer-side payment must be recorded and verified before product handover. Payment is not required when creating a Seat Booking.

| Payment/charge | Confirmed event | Confirmed outcome | Unresolved transition |
|---|---|---|---|
| Product Price + Customer Platform Charge, cash | Customer pays Cash on Pickup at Destination Agent's Collection Point | Agent records cash; system updates payment record/status; Customer receives Digital Receipt; handover waits for required payment completion | Cash custody, reconciliation, and payment-record details are **PENDING DECISION**. |
| Customer-side cash payment | Responsible Agent receives payment | Agent records and verifies cash under the applicable workflow before corresponding handover | Status vocabulary, verification steps, correction handling, and charge/payment allocation remain **PENDING DECISION**. |
| Payment Deadline on an Offer | Deadline passes | No payment is required at Seat Booking; no payment-driven cancellation transition is established by the confirmed pickup-payment rule | The deadline's purpose and effect are **PENDING DECISION**. |
| Seller Platform Charge | Seller pays cash to Collection Agent at Seller handover | Agent records and verifies payment under the applicable workflow; handover is not complete until charge is confirmed; Seller receives a Digital Receipt with Amount, Payment Method, Transaction ID (if applicable), Date and Time, and related Offer/Order ID | Verification steps, charge/payment allocation, and receipt cardinality remain **PENDING DECISION**. |
| Delivery Charge | Customer sees an estimate before purchase; may pay cash during transport or at pickup | Status is tracked separately from other Customer charges. Admin defines estimation rules and maximum; Customer must not pay above that maximum. If actual transport cost exceeds the collected charge, Platform bears the excess and Customer is not charged extra; if lower, the difference is Platform revenue. Any applicable unpaid Customer-side Charge must be collected and verified before handover. | Exact estimation methodology, configured maximum amount(s), verification details, and charge/payment allocation remain **PENDING DECISION**. |
| Outstanding Customer-side payment | Before product handover | Applicable unpaid Charge is collected in cash and recorded/verified under the responsible Agent's workflow | Exact ordering relative to inspection and OTP remains **PENDING DECISION**. |
| Refund | Future feature | Refund processing is not part of the confirmed Pilot V1 pickup-payment workflow | Eligibility, amount, payment linkage, initiation, processing, status, timing, and supported methods remain **PENDING DECISION**. |

**PENDING DECISION:** Cash payment status vocabulary and recording/verification transitions, corrections, partial payment, reconciliation, and how future Refunds relate to recorded payments. These are missing design details, not proposed statuses. Online Payment and its provider/verification workflow are outside Pilot V1.

**Payment Deadline:** Product Price and Customer Platform Charge are paid in cash at pickup; Delivery Charge may be paid in cash during transport or at pickup. Payment is not required for Seller Group Confirmation. The retained Payment Deadline's purpose and any effect it has on an active booking remain **PENDING DECISION**.

**Actual transport cost allocation:** The confirmed basis is Product Type and Quantity. The exact formula is **PENDING DECISION**. Delivery Charge estimation is a separate calculation; the source says estimated transport cost depends on Product Type and Quantity and that Admin configures estimation rules and a maximum, but the estimation methodology remains **PENDING DECISION**.

## 4. Customer Order Status

| From / condition | Trigger and actor | Confirmed outcome | Notes |
|---|---|---|---|
| Purchase/Seat Booking | Customer purchases individually or through Group Buying | Both purchase types use the same Offer/Seat/Order model | The exact event that creates an Order is **PENDING DECISION**. |
| Active Seat Bookings under an Offer | Seller Group Confirms | Active bookings may be confirmed for fulfillment regardless of payment status; new Seat Booking stops | Payment status is not a confirmation condition. The exact Order creation trigger remains **PENDING DECISION**. |
| Order associated with a Shipment | Destination Agent receives Shipment | Destination Agent confirms each Customer Order as received separately | Receipt is per Order even when Orders share a Shipment. |
| Order ready for pickup | Destination Agent confirms receipt | Customer is notified with Order ID, Collection Point address, and Pickup Deadline | Notification delivery failure behavior is **PENDING DECISION**. |
| Order awaiting Customer pickup | Pickup Deadline passes without pickup | Agent reminds, then escalates to Admin; Order is not automatically cancelled solely for lateness | Admin's next action is **PENDING DECISION**. |
| Order awaiting handover | Customer provides Order ID, inspects product, and provides OTP; required payments are verified | Agent records handover and Order becomes Completed | Exact sequence for inspection, outstanding payment, OTP, and completion is **PENDING DECISION**. |
| Order before Seller Group Confirmation | Customer cancels | Customer may cancel; refund processing is a future feature | Any future refund eligibility and payment-specific handling remain **PENDING DECISION**. |
| Seller handover is short for a Customer Order | Collection Agent receives less than the quantity expected for the affected Order | Agent records the actual received quantity and supporting evidence, escalates the affected Order to Admin, and keeps its fulfillment on hold until Admin decides the operational action. Other unaffected Customer Orders in the same Shipment continue normally. | Record the Admin decision and related operational actions in the audit trail. Do not infer cancellation, replacement, refund, penalty, or financial adjustment. Admin's specific resolution, status names, release transitions, and exact quantity-to-Order mapping remain **PENDING DECISION**. |
| Confirmed Order | Seller cannot fulfill the Offer | Escalate the affected Offer/Order situation to Admin. Admin decides whether to hold or cancel the affected Offer/Order, or take another appropriate operational action; record the decision and related actions in the audit trail. | A problem affecting one Customer Order must not automatically stop or cancel other unaffected Customer Orders in the same Shipment. Status names and exact lifecycle transitions remain **PENDING DECISION**. Refund requirements follow the future Refund Policy; eligibility, amount, and processing are **PENDING DECISION**. |
| Order with a reported issue | Customer disputes before OTP, or Agent reports a Destination Agent receiving issue | Order is not Completed and affected product/Order is put on hold for Admin review | Exact Order status and release/closure transitions are **PENDING DECISION**. Seller handover shortage handling is described separately above. |
| Seller cannot fulfill after confirmation; Admin chooses cancellation | Admin cancels the affected Order | Record the cancellation and related operational actions; do not automatically stop or cancel other unaffected Orders in the Shipment | Any Refund requirement follows the future Refund Policy; eligibility, amount, and processing are **PENDING DECISION**. Detailed cancellation transitions remain **PENDING DECISION**. |

**PENDING DECISION:** Complete Order status vocabulary and transitions for seller confirmation, collection, transport, destination receipt, dispute, cancellation, refund, and completion. The Admin options for Seller inability to fulfill after confirmation are confirmed; their status transitions and detailed lifecycle, and cancellation outcomes for other scenarios/stages, remain unresolved.

## 5. Shipment Status

| From / condition | Trigger and actor | Confirmed outcome | Notes |
|---|---|---|---|
| Products collected for transport | Collection Agent sends products to Destination Agent | Collection Agent creates a Shipment record | Shipment is grouped by Product Offer + Destination Agent. |
| Shipment created/sent | Collection Agent arranges local transport | Shipment has destination, Offer reference, quantity, photos, transport handover date/time, and related Orders | Formal “in transit” status and transition are not defined. |
| Shipment arrives | Destination Agent receives products | Agent records quantity, visible condition, packaging, photos, time, and issues; each Customer Order is confirmed received separately | Formal receipt status label is not defined. |
| Issue affects one Customer's allocation | Destination Agent records an issue, or Seller handover is short for that Order | For a Seller handover shortage, Collection Agent records actual quantity and evidence, escalates the affected Order to Admin, and keeps it on hold until a decision. For a receiving issue, the affected Order is held/disputed for review. Other unaffected Orders continue normally and are not automatically stopped or cancelled. | Shipment-level issue/closure status and exact lifecycle transitions are **PENDING DECISION**. |

**PENDING DECISION:** Shipment status names, dispatch/arrival deadlines, failed/lost shipment transitions, partial receipt handling, transport issue resolution, and how a Shipment closes. The source defines shipment grouping and records but not a full Shipment state machine.

## 6. Dispute Status

| From / condition | Trigger and actor | Confirmed outcome | Notes |
|---|---|---|---|
| Before Customer OTP handover | Customer reports a problem at Destination Agent point | Customer may create a Dispute with description/photos; Order is not Completed; product is held for Admin review | Exact status label is not defined. |
| Receiving or transport issue identified | Agent reports shortage, visible damage, or another issue with evidence | Affected product/Order is held for Admin review; unaffected Orders continue | Exact point at which a shipment issue becomes a Customer Dispute is not defined. |
| Dispute under Admin review | Admin reviews evidence | Admin decides next action under the applicable policy; Refund processing is a future feature | Resolution matrix and review SLA are **PENDING DECISION**. |
| Dispute reviewed | Admin selects a remedy | Order may proceed to the applicable outcome | No complete transition to resolved, rejected, replacement, refunded, or reopened is specified. |

**PENDING DECISION:** Dispute statuses, who can add evidence or comment, review timelines, appeal/reopen behavior, and the transitions from Admin decision to Order, Refund, or replacement outcomes.

## 7. Refund Status

Refund processing is a future feature. The business documents retain refund-policy statements for future design, but do not define a Pilot V1 Refund status lifecycle or authorize refund implementation.

| Trigger | Confirmed refund rule | Unresolved status transition |
|---|---|---|
| Cancellation or Admin Dispute decision | Future Refund feature | No Pilot V1 Refund transition is defined; eligibility, components, amount, payment destination, status lifecycle, execution, and timing remain **PENDING DECISION**. |

**PENDING DECISION:** Future Refund status vocabulary, initiation authority, provider support, timing, failure/retry handling, partial refunds, and reconciliation. Do not infer a “requested → processing → completed” workflow from this document.

## Contradictions and missing transitions identified

No direct contradiction is introduced by this document; the following lifecycle details are explicitly incomplete in the business specification and must remain unresolved:

1. **Offer and Seat statuses:** Business outcomes exist, but initial status, publication, pause/edit, and full status vocabulary are absent.
2. **Payment Deadline:** Product Price and Customer Platform Charge are paid in cash at pickup; Delivery Charge may be paid in cash during transport or at pickup. Payment does not gate Seller Group Confirmation. The purpose and effect of the retained Payment Deadline remain **PENDING DECISION**.
3. **Order creation and status:** The Offer/Seat rules refer to Customer Orders, but the precise Order creation trigger and end-to-end status sequence are not specified.
4. **Pickup sequencing:** Outstanding Delivery Charge must be collected before handover; Customer inspects before OTP; completion requires verified payments. The exact order among inspection, payment, OTP, and completion is pending.
5. **Cash payment recording and verification:** The responsible Agent records cash payments; the precise verification workflow, applicable status transitions, and correction handling remain **PENDING DECISION**.
6. **Shipment lifecycle:** Grouping and recorded shipment events are specified, but dispatch, transit, loss, partial receipt, and closure transitions are not.
7. **Dispute and Refund lifecycle:** Refund processing is a future feature. Admin decision authority, future refund policy, status transitions, and processing timelines are not fully specified.
8. **Cancellation by fulfillment stage:** For Seller inability to fulfill after Seller Group Confirmation, the Admin decision options are confirmed: hold the affected Offer/Order, cancel it, or take another appropriate operational action. Status transitions and detailed lifecycle handling for those options remain pending, as do cancellation outcomes for other scenarios and fulfillment stages.
9. **Seller handover shortage:** Actual quantity/evidence recording, escalation, affected-Order hold pending Admin decision, and continued workflow for unaffected Orders are confirmed. Status names, release transitions, and exact quantity-to-Order mapping remain **PENDING DECISION**; no automatic cancellation, replacement, refund, penalty, or financial adjustment is defined.

## Rejected transitions/features

- Seat Transfer is rejected; do not add a Seat ownership-transfer transition.
- A separate Delivery Partner role and direct Delivery Partner handoff are rejected.
- Home delivery is not part of Pilot V1; fulfillment ends with Customer pickup at a Destination Agent Collection Point.
