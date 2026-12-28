export type UserRole = 'ADMIN' | 'MANAGER' | 'TENANT';

export type User = {
  id: string;
  email: string;
  role: UserRole;
};

export type MaintenanceRequest = {
  id: string;
  title: string;
  description?: string | null;
  priority: string;
  status: string;
  assignedTo?: string | null;
  createdAt: string;
};

export type VisitorEntry = {
  id: string;
  visitorName: string;
  mobileNumber?: string | null;
  purpose?: string | null;
  status: string;
  createdAt: string;
};

export type AccountingSummary = {
  month: number;
  year: number;
  income: string;
  expense: string;
  net: string;
};

export type PortalMe = {
  tenant: { id: string; firstName: string; lastName: string; mobileNumber: string; email?: string | null };
  agreement: {
    monthlyRent: string;
    securityDeposit: string;
    property: { propertyName: string; address: string; city: string };
    unit: { unitNumber: string };
  } | null;
};

export type CheckoutOrder = {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
};

export type LoginSession = {
  accessToken: string;
  user: User;
};

export type Property = {
  id: string;
  propertyName: string;
  propertyType: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
};

export type Tenant = {
  id: string;
  firstName: string;
  lastName: string;
  mobileNumber: string;
  email?: string | null;
};

export type Invoice = {
  id: string;
  month: number;
  year: number;
  rentAmount: string;
  paidAmount: string;
  balance: string;
  dueDate: string;
  status: string;
  agreement?: {
    tenant?: Tenant;
    property?: Property;
    unit?: { unitNumber: string };
  };
};

export type Payment = {
  id: string;
  amountPaid: string;
  paymentDate: string;
  paymentMode: string;
  referenceNumber?: string | null;
  invoice?: Invoice;
};

export type DashboardSummary = {
  totalProperties: number;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  totalTenants: number;
  expectedRent: string | number;
  collectedRent: string | number;
  pendingRent: string | number;
};

export type CollectionRow = {
  tenant: string;
  rent: string | number;
  collected: string | number;
  balance: string | number;
};

export type OutstandingRow = {
  tenant: string;
  dueAmount: string | number;
  daysOverdue: number;
};

export type PropertyPerformanceRow = {
  property: string;
  occupiedUnits: number;
  vacantUnits: number;
  expectedIncome: string | number;
  collectedIncome: string | number;
};

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
};
