-- CreateEnum
CREATE TYPE "account_role_code" AS ENUM ('CUSTOMER', 'SELLER', 'AGENT', 'ADMIN');

-- CreateEnum
CREATE TYPE "purchase_mode" AS ENUM ('INDIVIDUAL', 'GROUP');

-- CreateEnum
CREATE TYPE "platform_charge_component" AS ENUM ('CUSTOMER_PLATFORM_CHARGE', 'SELLER_PLATFORM_CHARGE');

-- CreateEnum
CREATE TYPE "charge_component" AS ENUM ('PRODUCT_PRICE', 'CUSTOMER_PLATFORM_CHARGE', 'SELLER_PLATFORM_CHARGE', 'DELIVERY_CHARGE');

-- CreateEnum
CREATE TYPE "cash_movement_stage" AS ENUM ('CUSTOMER_TO_AGENT_2', 'AGENT_2_TO_DRIVER', 'DRIVER_TO_AGENT_1', 'AGENT_1_TO_SELLER');

-- CreateTable
CREATE TABLE "accounts" (
    "id" UUID NOT NULL,
    "full_name" VARCHAR(160) NOT NULL,
    "mobile_number" VARCHAR(32) NOT NULL,
    "mobile_verified_at" TIMESTAMPTZ(6),
    "status" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_roles" (
    "account_id" UUID NOT NULL,
    "role" "account_role_code" NOT NULL,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_roles_pkey" PRIMARY KEY ("account_id","role")
);

-- CreateTable
CREATE TABLE "seller_profiles" (
    "account_id" UUID NOT NULL,
    "national_id" VARCHAR(32) NOT NULL,
    "business_information" TEXT NOT NULL,
    "approval_status" VARCHAR(32),
    "approved_at" TIMESTAMPTZ(6),
    "approved_by_account_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "seller_profiles_pkey" PRIMARY KEY ("account_id")
);

-- CreateTable
CREATE TABLE "agent_profiles" (
    "account_id" UUID NOT NULL,
    "status" TEXT,
    "operating_area" VARCHAR(160),
    "collection_point_name" VARCHAR(160),
    "collection_point_address" TEXT,
    "collection_point_division" VARCHAR(120),
    "collection_point_district" VARCHAR(120),
    "collection_point_upazila" VARCHAR(120),
    "collection_point_locality" VARCHAR(160),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "agent_profiles_pkey" PRIMARY KEY ("account_id")
);

-- CreateTable
CREATE TABLE "product_types" (
    "id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "delivery_charge_amount" DECIMAL(19,4),
    "delivery_charge_currency" CHAR(3),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "product_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_offers" (
    "id" UUID NOT NULL,
    "seller_account_id" UUID NOT NULL,
    "collection_agent_account_id" UUID NOT NULL,
    "product_type_id" UUID NOT NULL,
    "product_name" VARCHAR(200) NOT NULL,
    "product_description" TEXT,
    "image_reference" TEXT,
    "unit" VARCHAR(64) NOT NULL,
    "quantity_per_seat" DECIMAL(20,6) NOT NULL,
    "price_per_seat" DECIMAL(19,4) NOT NULL,
    "currency_code" CHAR(3) NOT NULL,
    "minimum_seats" INTEGER NOT NULL,
    "maximum_seats" INTEGER NOT NULL,
    "opening_stock_quantity" DECIMAL(20,6) NOT NULL,
    "reserved_stock" DECIMAL(20,6) NOT NULL,
    "available_stock" DECIMAL(20,6) NOT NULL,
    "offer_closes_at" TIMESTAMPTZ(6) NOT NULL,
    "payment_deadline_at" TIMESTAMPTZ(6) NOT NULL,
    "product_handover_at" TIMESTAMPTZ(6) NOT NULL,
    "status" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "product_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seat_bookings" (
    "id" UUID NOT NULL,
    "product_offer_id" UUID NOT NULL,
    "customer_account_id" UUID NOT NULL,
    "customer_order_id" UUID,
    "destination_agent_account_id" UUID NOT NULL,
    "seat_count" INTEGER NOT NULL,
    "product_name_snapshot" VARCHAR(200) NOT NULL,
    "quantity_per_seat_snapshot" DECIMAL(20,6) NOT NULL,
    "unit_price_snapshot" DECIMAL(19,4) NOT NULL,
    "currency_code" CHAR(3) NOT NULL,
    "status" TEXT,
    "booked_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "seat_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_orders" (
    "id" UUID NOT NULL,
    "order_number" VARCHAR(64) NOT NULL,
    "purchase_mode" "purchase_mode" NOT NULL,
    "status" TEXT,
    "pickup_deadline_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "customer_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipments" (
    "id" UUID NOT NULL,
    "shipment_number" VARCHAR(64) NOT NULL,
    "product_offer_id" UUID NOT NULL,
    "agent1_account_id" UUID NOT NULL,
    "agent2_account_id" UUID NOT NULL,
    "driver_reference" VARCHAR(200),
    "total_quantity" DECIMAL(20,6) NOT NULL,
    "status" TEXT,
    "seller_handover_at" TIMESTAMPTZ(6),
    "dispatched_at" TIMESTAMPTZ(6),
    "received_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "shipments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shipment_order_allocations" (
    "id" UUID NOT NULL,
    "shipment_id" UUID NOT NULL,
    "customer_order_id" UUID NOT NULL,
    "quantity" DECIMAL(20,6) NOT NULL,
    "collected_quantity" DECIMAL(20,6),
    "received_quantity" DECIMAL(20,6),
    "collected_at" TIMESTAMPTZ(6),
    "received_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shipment_order_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "charge_rules" (
    "id" UUID NOT NULL,
    "component" "platform_charge_component" NOT NULL,
    "amount" DECIMAL(19,4) NOT NULL,
    "currency_code" CHAR(3) NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "charge_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_charges" (
    "id" UUID NOT NULL,
    "customer_order_id" UUID NOT NULL,
    "component" "charge_component" NOT NULL,
    "product_type_id" UUID,
    "charge_rule_id" UUID,
    "amount" DECIMAL(19,4) NOT NULL,
    "currency_code" CHAR(3) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_charges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_movements" (
    "id" UUID NOT NULL,
    "stage" "cash_movement_stage" NOT NULL,
    "shipment_id" UUID,
    "from_account_id" UUID,
    "to_account_id" UUID,
    "driver_reference" VARCHAR(200),
    "total_amount" DECIMAL(19,4) NOT NULL,
    "currency_code" CHAR(3) NOT NULL,
    "occurred_at" TIMESTAMPTZ(6) NOT NULL,
    "recorded_by_account_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cash_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_movement_order_lines" (
    "id" UUID NOT NULL,
    "cash_movement_id" UUID NOT NULL,
    "customer_order_id" UUID NOT NULL,
    "order_charge_id" UUID NOT NULL,
    "amount" DECIMAL(19,4) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cash_movement_order_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_issues" (
    "id" UUID NOT NULL,
    "customer_order_id" UUID NOT NULL,
    "shipment_id" UUID,
    "issue_type" VARCHAR(64) NOT NULL,
    "description" TEXT NOT NULL,
    "actual_quantity_received" DECIMAL(20,6),
    "evidence_references" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" TEXT,
    "reported_by_account_id" UUID NOT NULL,
    "admin_decision" TEXT,
    "actions_taken" TEXT,
    "reviewed_by_account_id" UUID,
    "decided_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "order_issues_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "accounts_mobile_number_idx" ON "accounts"("mobile_number");

-- CreateIndex
CREATE INDEX "seller_profiles_approval_status_created_at_idx" ON "seller_profiles"("approval_status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "product_types_code_key" ON "product_types"("code");

-- CreateIndex
CREATE INDEX "product_offers_seller_account_id_created_at_idx" ON "product_offers"("seller_account_id", "created_at");

-- CreateIndex
CREATE INDEX "product_offers_collection_agent_account_id_idx" ON "product_offers"("collection_agent_account_id");

-- CreateIndex
CREATE INDEX "product_offers_product_type_id_idx" ON "product_offers"("product_type_id");

-- CreateIndex
CREATE INDEX "product_offers_status_offer_closes_at_idx" ON "product_offers"("status", "offer_closes_at");

-- CreateIndex
CREATE INDEX "seat_bookings_product_offer_id_status_idx" ON "seat_bookings"("product_offer_id", "status");

-- CreateIndex
CREATE INDEX "seat_bookings_customer_account_id_booked_at_idx" ON "seat_bookings"("customer_account_id", "booked_at");

-- CreateIndex
CREATE INDEX "seat_bookings_customer_order_id_idx" ON "seat_bookings"("customer_order_id");

-- CreateIndex
CREATE INDEX "seat_bookings_destination_agent_account_id_idx" ON "seat_bookings"("destination_agent_account_id");

-- CreateIndex
CREATE UNIQUE INDEX "customer_orders_order_number_key" ON "customer_orders"("order_number");

-- CreateIndex
CREATE INDEX "customer_orders_status_created_at_idx" ON "customer_orders"("status", "created_at");

-- CreateIndex
CREATE INDEX "customer_orders_pickup_deadline_at_idx" ON "customer_orders"("pickup_deadline_at");

-- CreateIndex
CREATE UNIQUE INDEX "shipments_shipment_number_key" ON "shipments"("shipment_number");

-- CreateIndex
CREATE INDEX "shipments_product_offer_id_agent2_account_id_idx" ON "shipments"("product_offer_id", "agent2_account_id");

-- CreateIndex
CREATE INDEX "shipments_agent1_account_id_status_idx" ON "shipments"("agent1_account_id", "status");

-- CreateIndex
CREATE INDEX "shipments_agent2_account_id_status_idx" ON "shipments"("agent2_account_id", "status");

-- CreateIndex
CREATE INDEX "shipment_order_allocations_customer_order_id_idx" ON "shipment_order_allocations"("customer_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "shipment_order_allocations_shipment_id_customer_order_id_key" ON "shipment_order_allocations"("shipment_id", "customer_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "charge_rules_component_key" ON "charge_rules"("component");

-- CreateIndex
CREATE INDEX "order_charges_customer_order_id_component_idx" ON "order_charges"("customer_order_id", "component");

-- CreateIndex
CREATE INDEX "order_charges_product_type_id_idx" ON "order_charges"("product_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_charges_id_customer_order_id_key" ON "order_charges"("id", "customer_order_id");

-- CreateIndex
CREATE INDEX "cash_movements_shipment_id_occurred_at_idx" ON "cash_movements"("shipment_id", "occurred_at");

-- CreateIndex
CREATE INDEX "cash_movements_from_account_id_occurred_at_idx" ON "cash_movements"("from_account_id", "occurred_at");

-- CreateIndex
CREATE INDEX "cash_movements_to_account_id_occurred_at_idx" ON "cash_movements"("to_account_id", "occurred_at");

-- CreateIndex
CREATE INDEX "cash_movement_order_lines_customer_order_id_idx" ON "cash_movement_order_lines"("customer_order_id");

-- CreateIndex
CREATE INDEX "cash_movement_order_lines_cash_movement_id_idx" ON "cash_movement_order_lines"("cash_movement_id");

-- CreateIndex
CREATE INDEX "order_issues_customer_order_id_created_at_idx" ON "order_issues"("customer_order_id", "created_at");

-- CreateIndex
CREATE INDEX "order_issues_status_created_at_idx" ON "order_issues"("status", "created_at");

-- AddForeignKey
ALTER TABLE "account_roles" ADD CONSTRAINT "account_roles_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_profiles" ADD CONSTRAINT "seller_profiles_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seller_profiles" ADD CONSTRAINT "seller_profiles_approved_by_account_id_fkey" FOREIGN KEY ("approved_by_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_profiles" ADD CONSTRAINT "agent_profiles_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_offers" ADD CONSTRAINT "product_offers_seller_account_id_fkey" FOREIGN KEY ("seller_account_id") REFERENCES "seller_profiles"("account_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_offers" ADD CONSTRAINT "product_offers_collection_agent_account_id_fkey" FOREIGN KEY ("collection_agent_account_id") REFERENCES "agent_profiles"("account_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_offers" ADD CONSTRAINT "product_offers_product_type_id_fkey" FOREIGN KEY ("product_type_id") REFERENCES "product_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_bookings" ADD CONSTRAINT "seat_bookings_product_offer_id_fkey" FOREIGN KEY ("product_offer_id") REFERENCES "product_offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_bookings" ADD CONSTRAINT "seat_bookings_customer_account_id_fkey" FOREIGN KEY ("customer_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_bookings" ADD CONSTRAINT "seat_bookings_customer_order_id_fkey" FOREIGN KEY ("customer_order_id") REFERENCES "customer_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_bookings" ADD CONSTRAINT "seat_bookings_destination_agent_account_id_fkey" FOREIGN KEY ("destination_agent_account_id") REFERENCES "agent_profiles"("account_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_product_offer_id_fkey" FOREIGN KEY ("product_offer_id") REFERENCES "product_offers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_agent1_account_id_fkey" FOREIGN KEY ("agent1_account_id") REFERENCES "agent_profiles"("account_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_agent2_account_id_fkey" FOREIGN KEY ("agent2_account_id") REFERENCES "agent_profiles"("account_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_order_allocations" ADD CONSTRAINT "shipment_order_allocations_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shipment_order_allocations" ADD CONSTRAINT "shipment_order_allocations_customer_order_id_fkey" FOREIGN KEY ("customer_order_id") REFERENCES "customer_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_charges" ADD CONSTRAINT "order_charges_customer_order_id_fkey" FOREIGN KEY ("customer_order_id") REFERENCES "customer_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_charges" ADD CONSTRAINT "order_charges_product_type_id_fkey" FOREIGN KEY ("product_type_id") REFERENCES "product_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_charges" ADD CONSTRAINT "order_charges_charge_rule_id_fkey" FOREIGN KEY ("charge_rule_id") REFERENCES "charge_rules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_from_account_id_fkey" FOREIGN KEY ("from_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_to_account_id_fkey" FOREIGN KEY ("to_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_recorded_by_account_id_fkey" FOREIGN KEY ("recorded_by_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movement_order_lines" ADD CONSTRAINT "cash_movement_order_lines_cash_movement_id_fkey" FOREIGN KEY ("cash_movement_id") REFERENCES "cash_movements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_movement_order_lines" ADD CONSTRAINT "cash_movement_order_lines_order_charge_id_customer_order_i_fkey" FOREIGN KEY ("order_charge_id", "customer_order_id") REFERENCES "order_charges"("id", "customer_order_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_issues" ADD CONSTRAINT "order_issues_customer_order_id_fkey" FOREIGN KEY ("customer_order_id") REFERENCES "customer_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_issues" ADD CONSTRAINT "order_issues_shipment_id_fkey" FOREIGN KEY ("shipment_id") REFERENCES "shipments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_issues" ADD CONSTRAINT "order_issues_reported_by_account_id_fkey" FOREIGN KEY ("reported_by_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_issues" ADD CONSTRAINT "order_issues_reviewed_by_account_id_fkey" FOREIGN KEY ("reviewed_by_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
