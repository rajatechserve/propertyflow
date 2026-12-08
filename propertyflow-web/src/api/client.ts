import axios from 'axios';
import { buildApiError, toApiError } from '../utils/errors';
import type { ApiEnvelope } from '../types';

export const TOKEN_KEY = 'propertyflow-token';
export const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '/api';

export const http = axios.create({ baseURL: API_URL, timeout: 20000 });

http.interceptors.request.use((config) => {
  const token = window.sessionStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const isLogin = error.config?.url?.includes('/auth/login');
      if (status === 401 && !isLogin && window.sessionStorage.getItem(TOKEN_KEY)) {
        window.sessionStorage.removeItem(TOKEN_KEY);
        window.location.assign('/login');
      }
      return Promise.reject(
        error.response
          ? buildApiError(status, error.response.data)
          : toApiError(new Error('Unable to reach the server. Check your connection.')),
      );
    }
    return Promise.reject(toApiError(error));
  },
);

export async function get<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  const res = await http.get<ApiEnvelope<T>>(path, { params: clean(params) });
  return res.data.data;
}

export async function post<T>(path: string, body?: unknown): Promise<T> {
  const res = await http.post<ApiEnvelope<T>>(path, body);
  return res.data.data;
}

export async function patch<T>(path: string, body?: unknown): Promise<T> {
  const res = await http.patch<ApiEnvelope<T>>(path, body);
  return res.data.data;
}

export async function del<T>(path: string): Promise<T> {
  const res = await http.delete<ApiEnvelope<T>>(path);
  return res.data.data;
}

export async function download(path: string, params: Record<string, unknown>): Promise<{ blob: Blob; disposition: unknown }> {
  const res = await http.get<Blob>(path, { params: clean(params), responseType: 'blob' });
  return { blob: res.data, disposition: res.headers['content-disposition'] };
}

function clean(params?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!params) return undefined;
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ''));
}

export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
