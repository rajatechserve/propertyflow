import { randomInt, randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { api, credentials, signIn } from './helpers';

test('persisted tenant profile can be found through authenticated navigation', async ({ page }) => {
  credentials();
  await page.goto('/tenants');
  await expect(page.getByTestId('login-submit')).toBeVisible();
  await signIn(page);
  const firstName = `Browser${randomUUID().slice(0, 8)}`;
  const tenant = await api(page, '/tenants', 'POST', {
    firstName,
    lastName: 'Acceptance',
    mobileNumber: `9${randomInt(100000000, 1000000000)}`,
    email: `${randomUUID()}@example.com`,
  });
  try {
    await page.getByRole('link', { name: 'Tenants', exact: true }).click();
    await expect(page.getByTestId('tenants-page')).toBeVisible();
    await page.getByRole('textbox', { name: /search/i }).fill(firstName);
    await expect(page.getByText(new RegExp(firstName))).toBeVisible();
    await page.reload();
    await page.getByRole('textbox', { name: /search/i }).fill(firstName);
    await expect(page.getByText(new RegExp(firstName))).toBeVisible();
    const persisted = await api(page, `/tenants/${tenant.id}`);
    expect(persisted.firstName).toBe(firstName);
  } finally {
    await api(page, `/tenants/${tenant.id}`, 'DELETE');
  }
});
