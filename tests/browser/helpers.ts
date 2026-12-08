import { expect, type Page } from '@playwright/test';

export function credentials() {
  if (
    process.env.PROPERTYFLOW_TEST_DISPOSABLE !== 'true' ||
    !process.env.PROPERTYFLOW_TEST_EMAIL ||
    !process.env.PROPERTYFLOW_TEST_PASSWORD
  ) {
    throw new Error('Dedicated disposable test environment and explicit admin credentials required.');
  }
  return {
    email: process.env.PROPERTYFLOW_TEST_EMAIL,
    password: process.env.PROPERTYFLOW_TEST_PASSWORD,
  };
}

export async function signIn(page: Page) {
  const { email, password } = credentials();
  await page.goto('/login');
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill(password);
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('dashboard-page')).toBeVisible();
}

export async function api(page: Page, path: string, method = 'GET', data?: unknown) {
  const token = await page.evaluate(() => sessionStorage.getItem('propertyflow-token'));
  if (!token || !process.env.PROPERTYFLOW_TEST_API_URL) {
    throw new Error('Authenticated browser token and PROPERTYFLOW_TEST_API_URL are required.');
  }
  const response = await page.request.fetch(`${process.env.PROPERTYFLOW_TEST_API_URL}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    data,
  });
  expect(response.ok(), `${method} ${path}: ${await response.text()}`).toBeTruthy();
  const result: { success: boolean; data: Record<string, unknown> } = await response.json();
  expect(result.success).toBe(true);
  return result.data;
}
