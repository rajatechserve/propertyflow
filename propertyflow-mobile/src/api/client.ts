import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import * as FileSystem from 'expo-file-system';
import type {
  CollectionRow,
  DashboardSummary,
  Invoice,
  LoginSession,
  OutstandingRow,
  Page,
  Payment,
  Property,
  PropertyPerformanceRow,
  Tenant,
  User,
} from '../types';

declare const process: {
  env: {
    EXPO_PUBLIC_API_URL?: string;
  };
};

type Envelope<T> = {
  success: boolean;
  message: string;
  data: T;
  errors?: unknown[];
};

type PageParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number | undefined,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://10.0.2.2:3000/api';

const http = axios.create({ baseURL: API_URL, timeout: 15000 });
let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error: AxiosError<Envelope<unknown>>) => {
    const message = error.response?.data?.message ?? error.message ?? 'The request failed.';
    return Promise.reject(new ApiError(message, error.response?.status));
  },
);

async function data<T>(promise: Promise<{ data: Envelope<T> }>): Promise<T> {
  const response = await promise;
  if (!response.data.success) {
    throw new ApiError(response.data.message || 'The server rejected the request.', undefined);
  }
  return response.data.data;
}

function queryString(params: PageParams = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export async function login(email: string, password: string) {
  return data<LoginSession>(http.post('/auth/login', { email, password }));
}

export async function getProfile() {
  return data<User>(http.get('/auth/profile'));
}

export async function logout() {
  return data<unknown>(http.post('/auth/logout'));
}

export async function getDashboard() {
  return data<DashboardSummary>(http.get('/dashboard'));
}

export async function listProperties(params: PageParams = {}) {
  return data<Page<Property>>(http.get(`/properties${queryString(params)}`));
}

export async function createProperty(input: Omit<Property, 'id'>) {
  return data<Property>(http.post('/properties', input));
}

export async function listTenants(params: PageParams = {}) {
  return data<Page<Tenant>>(http.get(`/tenants${queryString(params)}`));
}

export async function createTenant(input: Omit<Tenant, 'id'>) {
  return data<Tenant>(http.post('/tenants', input));
}

export async function listInvoices(params: PageParams = {}) {
  return data<Page<Invoice>>(http.get(`/invoices${queryString(params)}`));
}

export async function recordPayment(input: {
  invoiceId: string;
  amountPaid: number;
  paymentDate: string;
  paymentMode: 'CASH' | 'UPI' | 'CHEQUE' | 'BANK_TRANSFER' | 'ONLINE';
  referenceNumber?: string;
}) {
  return data<Payment>(http.post('/payments', input));
}

export async function listPayments(params: PageParams = {}) {
  return data<Page<Payment>>(http.get(`/payments${queryString(params)}`));
}

export async function getCollectionReport(month: number, year: number) {
  return data<CollectionRow[]>(http.get(`/reports/collection?month=${month}&year=${year}`));
}

export async function getOutstandingReport(month: number, year: number) {
  return data<OutstandingRow[]>(
    http.get(`/reports/outstanding?month=${month}&year=${year}`),
  );
}

export async function getPropertyPerformanceReport(month: number, year: number) {
  return data<PropertyPerformanceRow[]>(
    http.get(`/reports/property-performance?month=${month}&year=${year}`),
  );
}

export async function downloadReport(
  type: 'collection' | 'outstanding' | 'property-performance',
  format: 'excel' | 'pdf',
  month: number,
  year: number,
) {
  const directory = FileSystem.documentDirectory;
  if (!directory) throw new Error('The device document directory is unavailable.');
  const extension = format === 'excel' ? 'xlsx' : 'pdf';
  const filename = `propertyflow-${type}-${year}-${String(month).padStart(2, '0')}.${extension}`;
  const result = await FileSystem.downloadAsync(
    `${API_URL}/reports/${type}/export?format=${format}&month=${month}&year=${year}`,
    `${directory}${filename}`,
    {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    },
  );
  if (result.status < 200 || result.status >= 300) {
    await FileSystem.deleteAsync(result.uri, { idempotent: true });
    throw new ApiError(`Report download failed with HTTP ${result.status}.`, result.status);
  }
  return result.uri;
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'An unexpected error occurred.';
}

export async function listOf<T>(path: string, params: PageParams = {}) {
  return data<Page<T>>(http.get(`${path}${queryString(params)}`));
}

export async function postTo<T>(path: string, body?: unknown) {
  return data<T>(http.post(path, body));
}

export async function patchTo<T>(path: string, body?: unknown) {
  return data<T>(http.patch(path, body));
}

export async function getFrom<T>(path: string) {
  return data<T>(http.get(path));
}

export async function acceptInvitation(input: { token: string; email?: string; password: string }) {
  return data<{ done: boolean; email: string }>(http.post('/invitations/accept', input));
}

export async function registerDevice(token: string, platform: 'ios' | 'android') {
  return data<{ registered: boolean }>(http.post('/devices', { token, platform }));
}
