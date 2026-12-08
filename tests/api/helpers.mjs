import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';

export function configuration() {
  assert.equal(
    process.env.PROPERTYFLOW_TEST_DISPOSABLE,
    'true',
    'Set PROPERTYFLOW_TEST_DISPOSABLE=true only for a dedicated disposable test database.',
  );
  const baseUrl = process.env.PROPERTYFLOW_TEST_API_URL;
  const email = process.env.PROPERTYFLOW_TEST_EMAIL;
  const password = process.env.PROPERTYFLOW_TEST_PASSWORD;
  assert.ok(baseUrl && email && password, 'Explicit test API URL and admin credentials are required.');
  return { baseUrl: baseUrl.replace(/\/$/, ''), email, password };
}

export async function request(path, { token, method = 'GET', body, expected = 200 } = {}) {
  const { baseUrl } = configuration();
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const json = await response.json();
  const accepted = Array.isArray(expected) ? expected : [expected];
  assert.ok(
    accepted.includes(response.status),
    `${method} ${path}: expected ${accepted}, got ${response.status}: ${JSON.stringify(json)}`,
  );
  assert.equal(json.success, response.ok);
  assert.equal(typeof json.message, 'string');
  if (!response.ok) assert.ok(Array.isArray(json.errors));
  return { response, json, data: json.data };
}

export async function login() {
  const { email, password } = configuration();
  const { data } = await request('/auth/login', {
    method: 'POST',
    body: { email, password },
    expected: [200, 201],
  });
  assert.equal(typeof data.accessToken, 'string');
  assert.equal(data.user.email, email);
  return data.accessToken;
}

export async function logout(token) {
  await request('/auth/logout', { token, method: 'POST', expected: [200, 201] });
}

export async function createProperty(token) {
  const { data } = await request('/properties', {
    token,
    method: 'POST',
    expected: 201,
    body: {
      propertyName: `Acceptance ${randomUUID()}`,
      propertyType: 'APARTMENT',
      address: '10 Test Street',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600001',
    },
  });
  assert.match(data.id, /^[0-9a-f-]{36}$/i);
  return data;
}

export async function createTenant(token) {
  const { data } = await request('/tenants', {
    token,
    method: 'POST',
    expected: 201,
    body: {
      firstName: 'Acceptance',
      lastName: randomUUID(),
      mobileNumber: `9${randomInt(100000000, 1000000000)}`,
      email: `test-${randomUUID()}@example.com`,
      address: '10 Test Street',
    },
  });
  return data;
}

export async function binary(path, token) {
  const { baseUrl } = configuration();
  const response = await fetch(`${baseUrl}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    signal: AbortSignal.timeout(15000),
  });
  return { response, bytes: Buffer.from(await response.arrayBuffer()) };
}

export function currentPeriod() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  return {
    year,
    month,
    startDate: new Date(Date.UTC(year, month - 1, 1)).toISOString(),
    endDate: new Date(Date.UTC(year, month, 0)).toISOString(),
  };
}
