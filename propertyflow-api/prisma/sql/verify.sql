-- Verify a freshly migrated database populated with the demo seed.
DO $$
DECLARE
  missing text;
BEGIN
  SELECT string_agg(name, ', ') INTO missing
  FROM unnest(ARRAY['User', 'RevokedToken', 'Property', 'Unit', 'Tenant', 'Agreement', 'Invoice', 'Payment', 'Document', '_prisma_migrations']) AS name
  WHERE to_regclass(format('public.%I', name)) IS NULL;
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'Missing tables: %', missing;
  END IF;
  IF (SELECT count(*) FROM "Property" WHERE "id" IN ('10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003')) <> 3
     OR (SELECT count(*) FROM "Unit" WHERE "propertyId" IN ('10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003')) <> 5
     OR (SELECT count(*) FROM "Agreement" WHERE "id" IN ('40000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003')) <> 3
     OR (SELECT count(*) FROM "Tenant" WHERE "id" IN ('30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003')) <> 3
     OR (SELECT count(*) FROM "Invoice" WHERE "agreementId" IN ('40000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003')) <> 9
     OR (SELECT count(*) FROM "Payment" p JOIN "Invoice" i ON i."id" = p."invoiceId" WHERE i."agreementId" IN ('40000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003')) <> 6
     OR NOT EXISTS (SELECT 1 FROM "User" WHERE "role" = 'ADMIN' AND NOT "isDeleted") THEN
    RAISE EXCEPTION 'Missing or unexpected demo data';
  END IF;
  IF EXISTS (
    SELECT 1 FROM "Invoice" i LEFT JOIN "Payment" p ON p."invoiceId" = i."id" AND NOT p."isDeleted"
    WHERE i."agreementId" IN ('40000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003')
    GROUP BY i."id" HAVING i."paidAmount" <> COALESCE(sum(p."amountPaid"), 0)
  ) THEN
    RAISE EXCEPTION 'Demo invoice and payment totals disagree';
  END IF;
END $$;

SELECT 'User' AS table_name, count(*) AS rows FROM "User"
UNION ALL SELECT 'RevokedToken', count(*) FROM "RevokedToken"
UNION ALL SELECT 'Property', count(*) FROM "Property"
UNION ALL SELECT 'Unit', count(*) FROM "Unit"
UNION ALL SELECT 'Tenant', count(*) FROM "Tenant"
UNION ALL SELECT 'Agreement', count(*) FROM "Agreement"
UNION ALL SELECT 'Invoice', count(*) FROM "Invoice"
UNION ALL SELECT 'Payment', count(*) FROM "Payment"
UNION ALL SELECT 'Document', count(*) FROM "Document"
ORDER BY table_name;
