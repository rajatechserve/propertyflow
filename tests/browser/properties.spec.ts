import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { api, credentials, signIn } from './helpers';

test('persisted property renders and remains searchable after reload', async ({ page }) => {
  credentials();
  await page.goto('/properties');
  await expect(page.getByTestId('login-submit')).toBeVisible();
  await signIn(page);
  const propertyName = `Browser ${randomUUID()}`;
  const property = await api(page, '/properties', 'POST', {
    propertyName,
    propertyType: 'APARTMENT',
    address: '20 Browser Test Street',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '600001',
  });
  try {
    await page.goto('/properties');
    await expect(page.getByTestId('properties-page')).toBeVisible();
    await page.getByRole('textbox', { name: /search/i }).fill(propertyName);
    await expect(page.getByText(propertyName, { exact: true })).toBeVisible();
    await page.reload();
    await page.getByRole('textbox', { name: /search/i }).fill(propertyName);
    await expect(page.getByText(propertyName, { exact: true })).toBeVisible();
    const persisted = await api(page, `/properties/${property.id}`);
    expect(persisted.propertyName).toBe(propertyName);
  } finally {
    await api(page, `/properties/${property.id}`, 'DELETE');
  }
});
