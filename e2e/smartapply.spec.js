import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { mockApi } from './mockApi.js';

test('public login is accessible and signs an Admin into the dashboard', async ({ page }) => {
  await mockApi(page);
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(accessibility.violations).toEqual([]);
  await page.getByLabel('Email address').fill('admin@example.com');
  await page.locator('input[name="password"]').fill('Admin123!');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByText('Total Placed Students', { exact: true })).toBeVisible();
});

test('Admin manages students and sees calculated count feedback', async ({ page }) => {
  await mockApi(page, { initialRole: 'admin' });
  await page.goto('/students');
  await expect(page.getByRole('heading', { name: 'Students' })).toBeVisible();
  await expect(page.getByText('Asha Patil')).toBeVisible();
  await page.getByRole('button', { name: 'Log Applications' }).click();
  await page.getByLabel('Applications on this date').fill('10');
  await page.getByLabel('Application date').fill('2025-10-12');
  await page.getByRole('button', { name: 'Save count' }).click();
  await expect(page.getByText('10 applications recorded for 2025-10-12')).toBeVisible();
});

test('Student sees only self-service navigation and updates own total', async ({
  page,
  isMobile,
}) => {
  await mockApi(page, { initialRole: 'student' });
  await page.goto('/my-profile');
  await expect(page.getByRole('heading', { name: 'My profile' })).toBeVisible();
  if (isMobile) await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByText('Users', { exact: true })).toHaveCount(0);
  if (isMobile) await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Record daily applications' }).click();
  await page.getByLabel('Applications on this date').fill('12');
  await page.getByRole('button', { name: 'Save count' }).click();
  await expect(page.getByText('12 applications recorded for')).toBeVisible();
});

test('authenticated Admin dashboard has no serious accessibility violations', async ({ page }) => {
  await mockApi(page, { initialRole: 'admin' });
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((item) => ['critical', 'serious'].includes(item.impact)),
  ).toEqual([]);
});
