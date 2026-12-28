export type PropertyType = 'APARTMENT' | 'INDEPENDENT_HOUSE' | 'COMMERCIAL' | 'PG' | 'HOSTEL';
export type UnitStatus = 'OCCUPIED' | 'VACANT';
export type AgreementStatus = 'ACTIVE' | 'EXPIRED' | 'TERMINATED';
export type InvoiceStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE';
export type PaymentMode = 'CASH' | 'UPI' | 'CHEQUE' | 'BANK_TRANSFER' | 'ONLINE';
export type DocumentType = 'AADHAAR' | 'PAN' | 'RENTAL_AGREEMENT' | 'PROPERTY';

export const PROPERTY_TYPES: PropertyType[] = [
  'APARTMENT',
  'INDEPENDENT_HOUSE',
  'COMMERCIAL',
  'PG',
  'HOSTEL',
];
export const UNIT_STATUSES: UnitStatus[] = ['OCCUPIED', 'VACANT'];
export const AGREEMENT_STATUSES: AgreementStatus[] = ['ACTIVE', 'EXPIRED', 'TERMINATED'];
export const INVOICE_STATUSES: InvoiceStatus[] = ['PENDING', 'PARTIAL', 'PAID', 'OVERDUE'];
export const PAYMENT_MODES: PaymentMode[] = ['CASH', 'UPI', 'CHEQUE', 'BANK_TRANSFER', 'ONLINE'];
export const DOCUMENT_TYPES: DocumentType[] = ['AADHAAR', 'PAN', 'RENTAL_AGREEMENT', 'PROPERTY'];

export type Role = 'ADMIN' | 'MANAGER' | 'TENANT';

export const roleLabel = (role?: Role): string => {
  if (role === 'ADMIN') return 'Administrator';
  if (role === 'TENANT') return 'Tenant';
  return 'Property Owner';
};

export interface User {
  id: string;
  email: string;
  fullName?: string | null;
  role: Role;
}

export interface LoginResult {
  accessToken: string;
  user: User;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: unknown[];
}

export interface Property {
  id: string;
  propertyName: string;
  propertyType: PropertyType;
  address: string;
  city: string;
  state: string;
  pincode: string;
  description?: string | null;
}

export interface Unit {
  id: string;
  propertyId: string;
  unitNumber: string;
  floor?: number | string | null;
  rentAmount: string;
  maintenanceAmount: string;
  status: UnitStatus;
  property?: Pick<Property, 'id' | 'propertyName'> | null;
}

export interface Tenant {
  id: string;
  firstName: string;
  lastName: string;
  mobileNumber: string;
  email?: string | null;
  aadhaarNumber?: string | null;
  panNumber?: string | null;
  address?: string | null;
  emergencyContact?: string | null;
}

export interface Agreement {
  id: string;
  tenantId: string;
  propertyId: string;
  unitId: string;
  startDate: string;
  endDate: string;
  monthlyRent: string;
  securityDeposit: string;
  dueDay: number;
  status: AgreementStatus;
  tenant?: Pick<Tenant, 'id' | 'firstName' | 'lastName'> | null;
  property?: Pick<Property, 'id' | 'propertyName'> | null;
  unit?: Pick<Unit, 'id' | 'unitNumber'> | null;
}

export interface Invoice {
  id: string;
  agreementId: string;
  month: number;
  year: number;
  rentAmount: string;
  dueDate: string;
  status: InvoiceStatus;
  paidAmount: string;
  balance: string;
  agreement?: Agreement | null;
}

export interface Payment {
  id: string;
  invoiceId: string;
  amountPaid: string;
  paymentDate: string;
  paymentMode: PaymentMode;
  referenceNumber?: string | null;
  remarks?: string | null;
  invoice?: Invoice | null;
}

export interface DocumentRecord {
  id: string;
  type: DocumentType;
  fileName?: string;
  originalName?: string;
  name?: string;
  mimeType?: string;
  size?: number;
  tenantId?: string | null;
  propertyId?: string | null;
  agreementId?: string | null;
  createdAt?: string;
}

export type DashboardData = Record<string, unknown>;
export type ReportRow = Record<string, unknown>;
export type ReportType = 'collection' | 'outstanding' | 'property-performance';
