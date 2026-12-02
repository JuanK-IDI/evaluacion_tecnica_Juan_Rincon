-- AlterTable
ALTER TABLE "claim_notices" ALTER COLUMN "driver_document_number" SET DATA TYPE VARCHAR(100),
ALTER COLUMN "driver_phone" SET DATA TYPE VARCHAR(100);

-- AddCheckConstraints
ALTER TABLE "claim_notices" ADD CONSTRAINT "claim_notices_driver_document_number_encrypted_check"
    CHECK ("driver_document_number" ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]+$') NOT VALID;

ALTER TABLE "claim_notices" ADD CONSTRAINT "claim_notices_driver_phone_encrypted_check"
    CHECK ("driver_phone" ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]+$') NOT VALID;
