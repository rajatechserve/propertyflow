import { expect, test } from '@playwright/test';
import { credentials, signIn } from './helpers';

test('invalid login, authenticated dashboard and reload persistence', async ({ page }) => {
  const { email } = credentials();
  await page.goto('/dashboard');
  await expect(page.getByTestId('login-submit')).toBeVisible();
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill('deliberately-invalid-password');
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('login-error')).toBeVisible();
  await signIn(page);
  await page.reload();
  await expect(page.getByTestId('dashboard-page')).toBeVisible();
  await expect(page.getByText('Total Properties', { exact: true })).toBeVisible();
});
