-- Development/demo data only. Run after Prisma migrations and the admin seed.
-- This transaction deliberately fails on a second run rather than changing data.
BEGIN;

INSERT INTO "Property" ("id", "propertyName", "propertyType", "address", "city", "state", "pincode", "description", "updatedAt") VALUES
  ('10000000-0000-0000-0000-000000000001', 'Green Valley Apartments', 'APARTMENT', '12 MG Road', 'Bengaluru', 'Karnataka', '560001', '3-storey apartment block', CURRENT_TIMESTAMP),
  ('10000000-0000-0000-0000-000000000002', 'Lakeview Villa', 'INDEPENDENT_HOUSE', '45 Lake Street', 'Chennai', 'Tamil Nadu', '600001', 'Independent 3BHK house', CURRENT_TIMESTAMP),
  ('10000000-0000-0000-0000-000000000003', 'City Center Mall Shops', 'COMMERCIAL', '7 Market Road', 'Hyderabad', 'Telangana', '500001', 'Ground-floor retail shops', CURRENT_TIMESTAMP);

INSERT INTO "Unit" ("id", "propertyId", "unitNumber", "floor", "rentAmount", "maintenanceAmount", "status", "updatedAt") VALUES
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'A-101', 1, 18000, 1500, 'OCCUPIED', CURRENT_TIMESTAMP),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'A-102', 1, 17500, 1500, 'OCCUPIED', CURRENT_TIMESTAMP),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'A-201', 2, 19000, 1500, 'VACANT', CURRENT_TIMESTAMP),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000002', 'Main', 0, 35000, 0, 'OCCUPIED', CURRENT_TIMESTAMP),
  ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000003', 'Shop-1', 0, 45000, 3000, 'VACANT', CURRENT_TIMESTAMP);

INSERT INTO "Tenant" ("id", "firstName", "lastName", "mobileNumber", "email", "address", "updatedAt") VALUES
  ('30000000-0000-0000-0000-000000000001', 'Ravi', 'Kumar', '9876543210', 'ravi.kumar@example.com', 'Bengaluru', CURRENT_TIMESTAMP),
  ('30000000-0000-0000-0000-000000000002', 'Priya', 'Sharma', '9876543211', 'priya.sharma@example.com', 'Mumbai', CURRENT_TIMESTAMP),
  ('30000000-0000-0000-0000-000000000003', 'Arun', 'Venkat', '9876543212', 'arun.venkat@example.com', 'Chennai', CURRENT_TIMESTAMP);

INSERT INTO "Agreement" ("id", "tenantId", "propertyId", "unitId", "startDate", "endDate", "monthlyRent", "securityDeposit", "dueDay", "status", "updatedAt") VALUES
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', CURRENT_DATE - INTERVAL '1 year', CURRENT_DATE + INTERVAL '2 years', 18000, 54000, 5, 'ACTIVE', CURRENT_TIMESTAMP),
  ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', CURRENT_DATE - INTERVAL '1 year', CURRENT_DATE + INTERVAL '2 years', 17500, 52500, 5, 'ACTIVE', CURRENT_TIMESTAMP),
  ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000004', CURRENT_DATE - INTERVAL '1 year', CURRENT_DATE + INTERVAL '2 years', 35000, 105000, 1, 'ACTIVE', CURRENT_TIMESTAMP);

INSERT INTO "Invoice" ("id", "agreementId", "month", "year", "rentAmount", "dueDate", "status", "paidAmount", "updatedAt")
SELECT gen_random_uuid(), a."id", EXTRACT(MONTH FROM m.month_start)::integer,
       EXTRACT(YEAR FROM m.month_start)::integer, a."monthlyRent",
       (m.month_start + (a."dueDay" - 1) * INTERVAL '1 day')::date,
       (CASE WHEN m.offset_months = 2 THEN 'PAID'
             WHEN m.offset_months = 1 AND a."id" = '40000000-0000-0000-0000-000000000002' THEN 'PARTIAL'
             WHEN m.offset_months = 1 THEN 'PAID' ELSE 'PENDING' END)::"InvoiceStatus",
       CASE WHEN m.offset_months = 2 THEN a."monthlyRent"
            WHEN m.offset_months = 1 AND a."id" = '40000000-0000-0000-0000-000000000002' THEN 10000
            WHEN m.offset_months = 1 THEN a."monthlyRent" ELSE 0 END,
       CURRENT_TIMESTAMP
FROM "Agreement" a
CROSS JOIN LATERAL (
  SELECT n AS offset_months, date_trunc('month', CURRENT_DATE) - n * INTERVAL '1 month' AS month_start
  FROM generate_series(0, 2) AS n
) m
WHERE a."id" IN ('40000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003');

INSERT INTO "Payment" ("id", "invoiceId", "amountPaid", "paymentDate", "paymentMode", "referenceNumber", "remarks", "updatedAt")
SELECT gen_random_uuid(), i."id", i."paidAmount", make_date(i."year", i."month", 3),
       'UPI', 'SAMPLE-' || i."id"::text, 'Sample payment', CURRENT_TIMESTAMP
FROM "Invoice" i
WHERE i."agreementId" IN ('40000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003')
  AND i."paidAmount" > 0;

COMMIT;
