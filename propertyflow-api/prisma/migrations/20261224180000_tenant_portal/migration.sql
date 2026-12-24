-- Tenant portal: tenants can own a login (role TENANT).
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'TENANT';

ALTER TABLE "Tenant" ADD COLUMN "userId" UUID;
CREATE UNIQUE INDEX "Tenant_userId_key" ON "Tenant"("userId");
ALTER TABLE "Tenant" ADD CONSTRAINT "Tenant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
