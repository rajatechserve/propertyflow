import assert from 'node:assert/strict';
import test from 'node:test';
import { configuration, login, logout, request } from './helpers.mjs';

test('login, profile persistence and server-side logout revocation', async () => {
  const { email } = configuration();
  await request('/auth/profile', { expected: 401 });
  await request('/auth/login', {
    method: 'POST',
    body: { email, password: 'deliberately-invalid-password' },
    expected: 401,
  });
  const token = await login();
  try {
    const { data: first } = await request('/auth/profile', { token });
    const { data: second } = await request('/auth/profile', { token });
    assert.equal(first.email, email);
    assert.equal(first.id, second.id);
    assert.equal(first.passwordHash, undefined);
    const { data: dashboard } = await request('/dashboard', { token });
    assert.deepEqual(Object.keys(dashboard).sort(), [
      'collectedRent',
      'expectedRent',
      'occupiedUnits',
      'pendingRent',
      'totalProperties',
      'totalTenants',
      'totalUnits',
      'vacantUnits',
    ]);
  } finally {
    await logout(token);
  }
  await request('/auth/profile', { token, expected: 401 });
  const freshToken = await login();
  try {
    await request('/auth/profile', { token: freshToken });
  } finally {
    await logout(freshToken);
  }
});
