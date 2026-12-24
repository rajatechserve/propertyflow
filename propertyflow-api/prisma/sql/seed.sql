-- Development/demo data only. Run after Prisma migrations and the admin seed.
-- This transaction deliberately fails on a second run rather than changing data.
BEGIN;

-- The sample workspace mirrors the Excel workflow using anonymized values:
-- room occupancy, advance/deposit tracking, rent plus utilities, maintenance,
-- visitor activity and move-out accounting.
INSERT INTO "Organization" ("id", "name", "slug", "settings", "updatedAt") VALUES
  ('00000000-0000-0000-0000-000000000001', 'Aishwaryam Residency Demo', 'aishwaryam-demo',
   '{"currency":"INR","rentDueDay":5,"utilityBilling":"metered"}', CURRENT_TIMESTAMP);

INSERT INTO "OrganizationUser" ("id", "organizationId", "userId", "role", "updatedAt")
SELECT '01000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', u."id", 'OWNER', CURRENT_TIMESTAMP
FROM "User" u
WHERE u."role" = 'ADMIN' AND u."isDeleted" = false
ORDER BY u."createdAt"
LIMIT 1;

INSERT INTO "SubscriptionPlan" ("id", "name", "description", "monthlyPrice", "annualPrice", "maxProperties", "maxUnits", "features", "updatedAt") VALUES
  ('02000000-0000-0000-0000-000000000001', 'Free', 'For getting started', 0, 0, 1, 10, '{"reports":true}', CURRENT_TIMESTAMP),
  ('02000000-0000-0000-0000-000000000002', 'Basic', 'For small landlords', 499, 4990, 5, 50, '{"reports":true,"notifications":true}', CURRENT_TIMESTAMP),
  ('02000000-0000-0000-0000-000000000003', 'Professional', 'For growing property portfolios', 1499, 14990, 25, 250, '{"reports":true,"notifications":true,"accounting":true}', CURRENT_TIMESTAMP),
  ('02000000-0000-0000-0000-000000000004', 'Enterprise', 'Configurable commercial plan', 4999, 49990, NULL, NULL, '{"reports":true,"notifications":true,"accounting":true,"api":true}', CURRENT_TIMESTAMP);

INSERT INTO "Subscription" ("id", "organizationId", "planId", "status", "trialEndsAt", "startsAt", "renewsAt", "updatedAt")
VALUES ('03000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001',
        '02000000-0000-0000-0000-000000000002', 'TRIALING', CURRENT_TIMESTAMP + INTERVAL '14 days',
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '14 days', CURRENT_TIMESTAMP);

INSERT INTO "Permission" ("id", "code", "description") VALUES
  ('04000000-0000-0000-0000-000000000001', 'property.read', 'View properties and units'),
  ('04000000-0000-0000-0000-000000000002', 'property.write', 'Create and update properties'),
  ('04000000-0000-0000-0000-000000000003', 'rent.collect', 'Record rent payments'),
  ('04000000-0000-0000-0000-000000000004', 'maintenance.manage', 'Manage maintenance requests');

INSERT INTO "RolePermission" ("id", "role", "permissionId") VALUES
  ('05000000-0000-0000-0000-000000000001', 'OWNER', '04000000-0000-0000-0000-000000000001'),
  ('05000000-0000-0000-0000-000000000002', 'OWNER', '04000000-0000-0000-0000-000000000002'),
  ('05000000-0000-0000-0000-000000000003', 'OWNER', '04000000-0000-0000-0000-000000000003'),
  ('05000000-0000-0000-0000-000000000004', 'OWNER', '04000000-0000-0000-0000-000000000004');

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

UPDATE "Property" SET "organizationId" = '00000000-0000-0000-0000-000000000001'
WHERE "id" IN ('10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003');
UPDATE "Unit" SET "organizationId" = '00000000-0000-0000-0000-000000000001'
WHERE "propertyId" IN ('10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003');
UPDATE "Tenant" SET "organizationId" = '00000000-0000-0000-0000-000000000001'
WHERE "id" IN ('30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000003');
UPDATE "Agreement" SET "organizationId" = '00000000-0000-0000-0000-000000000001'
WHERE "id" IN ('40000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003');
UPDATE "Invoice" SET "organizationId" = '00000000-0000-0000-0000-000000000001'
WHERE "agreementId" IN ('40000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003');
UPDATE "Payment" SET "organizationId" = '00000000-0000-0000-0000-000000000001'
WHERE "invoiceId" IN (SELECT "id" FROM "Invoice" WHERE "organizationId" = '00000000-0000-0000-0000-000000000001');

INSERT INTO "SecurityDepositTransaction" ("id", "organizationId", "agreementId", "type", "amount", "transactionDate", "description") VALUES
  ('06000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'RECEIPT', 54000, CURRENT_DATE - INTERVAL '1 year', 'Initial security deposit'),
  ('06000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', 'RECEIPT', 52500, CURRENT_DATE - INTERVAL '1 year', 'Initial security deposit'),
  ('06000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000003', 'RECEIPT', 105000, CURRENT_DATE - INTERVAL '1 year', 'Initial security deposit');

INSERT INTO "VisitorEntry" ("id", "organizationId", "propertyId", "unitId", "visitorName", "mobileNumber", "purpose", "status", "checkInAt", "checkOutAt", "approvedAt", "updatedAt") VALUES
  ('07000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Demo Visitor One', '9000000001', 'Family visit', 'CHECKED_OUT', CURRENT_TIMESTAMP - INTERVAL '1 day 2 hours', CURRENT_TIMESTAMP - INTERVAL '1 day', CURRENT_TIMESTAMP - INTERVAL '1 day 3 hours', CURRENT_TIMESTAMP);

INSERT INTO "MaintenanceRequest" ("id", "organizationId", "propertyId", "unitId", "tenantId", "title", "description", "priority", "status", "openedAt", "updatedAt") VALUES
  ('08000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'Leaking bathroom tap', 'Replace washer and inspect pipe joint', 'MEDIUM', 'IN_PROGRESS', CURRENT_TIMESTAMP - INTERVAL '3 days', CURRENT_TIMESTAMP);
INSERT INTO "MaintenanceExpense" ("id", "organizationId", "requestId", "propertyId", "description", "amount", "expenseDate") VALUES
  ('09000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '08000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Plumbing materials', 650, CURRENT_DATE - INTERVAL '2 days');

INSERT INTO "AccountingEntry" ("id", "organizationId", "propertyId", "type", "description", "amount", "entryDate", "referenceType", "referenceId") VALUES
  ('0a000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'EXPENSE', 'Maintenance sample expense', 650, CURRENT_DATE - INTERVAL '2 days', 'MaintenanceExpense', '09000000-0000-0000-0000-000000000001');

INSERT INTO "NotificationTemplate" ("id", "organizationId", "name", "channel", "template", "updatedAt") VALUES
  ('0b000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Rent due reminder', 'WHATSAPP', 'Hello {{tenantName}}, your rent of {{amount}} is due on {{dueDate}}.', CURRENT_TIMESTAMP),
  ('0b000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Payment confirmation', 'SMS', 'Payment of {{amount}} received for {{propertyName}}.', CURRENT_TIMESTAMP);

INSERT INTO "NotificationLog" ("id", "organizationId", "templateId", "recipient", "channel", "status", "payload", "sentAt") VALUES
  ('0c000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '0b000000-0000-0000-0000-000000000001', '9000000001', 'WHATSAPP', 'DELIVERED', '{"sample":true}', CURRENT_TIMESTAMP - INTERVAL '1 day');

COMMIT;
