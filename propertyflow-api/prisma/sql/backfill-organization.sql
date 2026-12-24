-- Assigns pre-existing single-landlord rows (organizationId IS NULL) to one organization.
-- Usage: psql -X -v ON_ERROR_STOP=1 -v org_id="'<organization uuid>'" -d propertyflow -f prisma/sql/backfill-organization.sql
BEGIN;

UPDATE "Property"  SET "organizationId" = :org_id::uuid WHERE "organizationId" IS NULL;
UPDATE "Tenant"    SET "organizationId" = :org_id::uuid WHERE "organizationId" IS NULL;
UPDATE "Unit"      SET "organizationId" = :org_id::uuid WHERE "organizationId" IS NULL;
UPDATE "Agreement" SET "organizationId" = :org_id::uuid WHERE "organizationId" IS NULL;
UPDATE "Invoice"   SET "organizationId" = :org_id::uuid WHERE "organizationId" IS NULL;
UPDATE "Payment"   SET "organizationId" = :org_id::uuid WHERE "organizationId" IS NULL;
UPDATE "Document"  SET "organizationId" = :org_id::uuid WHERE "organizationId" IS NULL;

COMMIT;
