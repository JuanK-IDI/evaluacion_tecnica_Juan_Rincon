-- CreateEnum
CREATE TYPE "vehicle_class" AS ENUM ('AUTOMOVIL', 'CAMIONETA', 'MOTO');

-- CreateEnum
CREATE TYPE "policy_status" AS ENUM ('ACTIVA', 'VENCIDA');

-- CreateEnum
CREATE TYPE "event_type" AS ENUM ('CHOQUE_SIMPLE', 'CHOQUE_CON_HERIDOS', 'HURTO_TOTAL', 'HURTO_PARCIAL');

-- CreateEnum
CREATE TYPE "claim_notice_status" AS ENUM ('REGISTRADO');

-- CreateEnum
CREATE TYPE "document_type" AS ENUM ('CC', 'CE', 'PA');

-- CreateTable
CREATE TABLE "policies" (
    "id" UUID NOT NULL,
    "policy_number" VARCHAR(11) NOT NULL,
    "plate" VARCHAR(6) NOT NULL,
    "vehicle_class" "vehicle_class" NOT NULL,
    "policyholder" VARCHAR(120) NOT NULL,
    "coverage_start_date" DATE NOT NULL,
    "coverage_end_date" DATE NOT NULL,
    "status" "policy_status" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "claim_notices" (
    "id" UUID NOT NULL,
    "claim_number" VARCHAR(16) NOT NULL,
    "policy_id" UUID NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL,
    "reported_at" TIMESTAMPTZ(3) NOT NULL,
    "event_type" "event_type" NOT NULL,
    "city" VARCHAR(60) NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "driver_document_type" "document_type" NOT NULL,
    "driver_document_number" VARCHAR(15) NOT NULL,
    "driver_phone" VARCHAR(10) NOT NULL,
    "is_late_notice" BOOLEAN NOT NULL,
    "status" "claim_notice_status" NOT NULL DEFAULT 'REGISTRADO',
    "agent_id" VARCHAR(20) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "claim_notices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "policies_policy_number_key" ON "policies"("policy_number");

-- CreateIndex
CREATE UNIQUE INDEX "claim_notices_claim_number_key" ON "claim_notices"("claim_number");

-- CreateIndex
CREATE INDEX "claim_notices_policy_occurred_at_idx" ON "claim_notices"("policy_id", "occurred_at" DESC, "id" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "claim_notices_same_event_key" ON "claim_notices"("policy_id", "occurred_at", "event_type");

-- AddForeignKey
ALTER TABLE "claim_notices" ADD CONSTRAINT "claim_notices_policy_id_fkey" FOREIGN KEY ("policy_id") REFERENCES "policies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- AddCheckConstraints
ALTER TABLE "policies" ADD CONSTRAINT "policies_policy_number_format_check"
    CHECK ("policy_number" ~ '^AUT-[0-9]{7}$');

ALTER TABLE "policies" ADD CONSTRAINT "policies_coverage_period_check"
    CHECK ("coverage_end_date" >= "coverage_start_date");

ALTER TABLE "policies" ADD CONSTRAINT "policies_plate_matches_vehicle_class_check"
    CHECK (
        ("vehicle_class" = 'MOTO' AND "plate" ~ '^[A-Z]{3}[0-9]{2}[A-Z]$')
        OR ("vehicle_class" <> 'MOTO' AND "plate" ~ '^[A-Z]{3}[0-9]{3}$')
    );

ALTER TABLE "claim_notices" ADD CONSTRAINT "claim_notices_claim_number_format_check"
    CHECK ("claim_number" ~ '^SIN-[0-9]{4}-[0-9]{7}$');

ALTER TABLE "claim_notices" ADD CONSTRAINT "claim_notices_occurred_before_reported_check"
    CHECK ("occurred_at" <= "reported_at");

ALTER TABLE "claim_notices" ADD CONSTRAINT "claim_notices_occurred_at_whole_minute_check"
    CHECK ("occurred_at" = date_trunc('minute', "occurred_at"));

ALTER TABLE "claim_notices" ADD CONSTRAINT "claim_notices_description_length_check"
    CHECK (char_length("description") BETWEEN 10 AND 500);

-- CreateSequence
CREATE SEQUENCE "claim_number_seq" AS INTEGER MINVALUE 1 MAXVALUE 9999999 NO CYCLE;
