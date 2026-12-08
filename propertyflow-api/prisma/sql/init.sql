-- PropertyFlow schema for PostgreSQL 17 (mirrors prisma/schema.prisma).
-- Run: psql -U postgres -p 5433 -d propertyflow -f init.sql

CREATE TYPE "Role" AS ENUM ('ADMIN', 'MANAGER');
CREATE TYPE "PropertyType" AS ENUM ('APARTMENT', 'INDEPENDENT_HOUSE', 'COMMERCIAL', 'PG', 'HOSTEL');
CREATE TYPE "UnitStatus" AS ENUM ('OCCUPIED', 'VACANT');
CREATE TYPE "AgreementStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'TERMINATED');
CREATE TYPE "InvoiceStatus" AS ENUM ('PENDING', 'PARTIAL', 'PAID', 'OVERDUE');
CREATE TYPE "PaymentMode" AS ENUM ('CASH', 'UPI', 'CHEQUE', 'BANK_TRANSFER');
CREATE TYPE "DocumentType" AS ENUM ('AADHAAR', 'PAN', 'RENTAL_AGREEMENT', 'PROPERTY');

CREATE TABLE "User" (
  "id"           UUID NOT NULL DEFAULT gen_random_uuid(),
  "email"        TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "fullName"     TEXT,
  "role"         "Role" NOT NULL DEFAULT 'ADMIN',
  "tokenVersion" INTEGER NOT NULL DEFAULT 0,
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy"    UUID,
  "updatedAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy"    UUID,
  "isDeleted"    BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RevokedToken" (
  "id"        UUID NOT NULL DEFAULT gen_random_uuid(),
  "jti"       TEXT NOT NULL,
  "userId"    UUID NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" UUID,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy" UUID,
  "isDeleted" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "RevokedToken_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Property" (
  "id"           UUID NOT NULL DEFAULT gen_random_uuid(),
  "propertyName" TEXT NOT NULL,
  "propertyType" "PropertyType" NOT NULL,
  "address"      TEXT NOT NULL,
  "city"         TEXT NOT NULL,
  "state"        TEXT NOT NULL,
  "pincode"      TEXT NOT NULL,
  "description"  TEXT,
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy"    UUID,
  "updatedAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy"    UUID,
  "isDeleted"    BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "Property_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Unit" (
  "id"                UUID NOT NULL DEFAULT gen_random_uuid(),
  "propertyId"        UUID NOT NULL,
  "unitNumber"        TEXT NOT NULL,
  "floor"             INTEGER,
  "rentAmount"        DECIMAL(12,2) NOT NULL,
  "maintenanceAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "status"            "UnitStatus" NOT NULL DEFAULT 'VACANT',
  "createdAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy"         UUID,
  "updatedAt"         TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy"         UUID,
  "isDeleted"         BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "Unit_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Tenant" (
  "id"               UUID NOT NULL DEFAULT gen_random_uuid(),
  "firstName"        TEXT NOT NULL,
  "lastName"         TEXT NOT NULL,
  "mobileNumber"     TEXT NOT NULL,
  "email"            TEXT,
  "aadhaarNumber"    TEXT,
  "panNumber"        TEXT,
  "address"          TEXT,
  "emergencyContact" TEXT,
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy"        UUID,
  "updatedAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy"        UUID,
  "isDeleted"        BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Agreement" (
  "id"              UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenantId"        UUID NOT NULL,
  "propertyId"      UUID NOT NULL,
  "unitId"          UUID NOT NULL,
  "startDate"       DATE NOT NULL,
  "endDate"         DATE NOT NULL,
  "terminatedAt"    DATE,
  "monthlyRent"     DECIMAL(12,2) NOT NULL,
  "securityDeposit" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "dueDay"          INTEGER NOT NULL DEFAULT 5,
  "status"          "AgreementStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy"       UUID,
  "updatedAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy"       UUID,
  "isDeleted"       BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "Agreement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Invoice" (
  "id"          UUID NOT NULL DEFAULT gen_random_uuid(),
  "agreementId" UUID NOT NULL,
  "month"       INTEGER NOT NULL,
  "year"        INTEGER NOT NULL,
  "rentAmount"  DECIMAL(12,2) NOT NULL,
  "dueDate"     DATE NOT NULL,
  "status"      "InvoiceStatus" NOT NULL DEFAULT 'PENDING',
  "paidAmount"  DECIMAL(12,2) NOT NULL DEFAULT 0,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy"   UUID,
  "updatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy"   UUID,
  "isDeleted"   BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Payment" (
  "id"              UUID NOT NULL DEFAULT gen_random_uuid(),
  "invoiceId"       UUID NOT NULL,
  "amountPaid"      DECIMAL(12,2) NOT NULL,
  "paymentDate"     DATE NOT NULL,
  "paymentMode"     "PaymentMode" NOT NULL,
  "referenceNumber" TEXT,
  "remarks"         TEXT,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy"       UUID,
  "updatedAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy"       UUID,
  "isDeleted"       BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Document" (
  "id"              UUID NOT NULL DEFAULT gen_random_uuid(),
  "type"            "DocumentType" NOT NULL,
  "originalName"    TEXT NOT NULL,
  "mimeType"        TEXT NOT NULL,
  "sizeBytes"       INTEGER NOT NULL,
  "checksum"        TEXT NOT NULL,
  "storageProvider" TEXT NOT NULL DEFAULT 'local',
  "filePath"        TEXT NOT NULL,
  "tenantId"        UUID,
  "propertyId"      UUID,
  "agreementId"     UUID,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy"       UUID,
  "updatedAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedBy"       UUID,
  "isDeleted"       BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "User_email_idx" ON "User"("email");
CREATE UNIQUE INDEX "RevokedToken_jti_key" ON "RevokedToken"("jti");
CREATE INDEX "RevokedToken_expiresAt_idx" ON "RevokedToken"("expiresAt");
CREATE INDEX "Property_city_idx" ON "Property"("city");
CREATE INDEX "Unit_propertyId_idx" ON "Unit"("propertyId");
CREATE INDEX "Tenant_mobileNumber_idx" ON "Tenant"("mobileNumber");
CREATE INDEX "Agreement_tenantId_idx" ON "Agreement"("tenantId");
CREATE INDEX "Agreement_unitId_idx" ON "Agreement"("unitId");
CREATE INDEX "Agreement_propertyId_idx" ON "Agreement"("propertyId");
CREATE INDEX "Agreement_status_idx" ON "Agreement"("status");
CREATE UNIQUE INDEX "Invoice_agreementId_month_year_key" ON "Invoice"("agreementId", "month", "year");
CREATE INDEX "Invoice_status_idx" ON "Invoice"("status");
CREATE INDEX "Invoice_year_month_idx" ON "Invoice"("year", "month");
CREATE INDEX "Payment_invoiceId_idx" ON "Payment"("invoiceId");
CREATE INDEX "Payment_paymentDate_idx" ON "Payment"("paymentDate");
CREATE INDEX "Document_tenantId_idx" ON "Document"("tenantId");
CREATE INDEX "Document_propertyId_idx" ON "Document"("propertyId");
CREATE INDEX "Document_agreementId_idx" ON "Document"("agreementId");

ALTER TABLE "Unit" ADD CONSTRAINT "Unit_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Agreement" ADD CONSTRAINT "Agreement_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Agreement" ADD CONSTRAINT "Agreement_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Agreement" ADD CONSTRAINT "Agreement_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "Agreement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Document" ADD CONSTRAINT "Document_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Document" ADD CONSTRAINT "Document_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Document" ADD CONSTRAINT "Document_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "Agreement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
