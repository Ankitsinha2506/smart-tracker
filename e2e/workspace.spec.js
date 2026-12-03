import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mockApi } from './mockApi.js';

for (const role of ['admin', 'staff', 'student']) {
  test(`${role} dashboard supports direct updates with role-specific actions`, async ({ page }, testInfo) => {
    await mockApi(page, { initialRole: role });
    let update;
    await page.route('**/api/v1/students/**/application-count', async route => {
      update = { url: route.request().url(), body: route.request().postDataJSON() };
      await route.fulfill({ json: { success: true, data: {} } });
    });
    await page.goto(role === 'student' ? '/dashboard' : '/workspace');
    await expect(page.getByText('Last refreshed', { exact: false })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.getByRole('button', { name: role === 'student' ? 'Record daily applications' : 'Update count', exact: true }).click();
    await page.getByLabel('Applications on this date').fill('10');
    await page.getByRole('button', { name: 'Save count', exact: true }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
    expect(update.body.dailyCount).toBe(10);
    expect(update.url).toContain(role === 'student' ? '/students/me/application-count' : '/students/507f1f77bcf86cd799439011/application-count');
    if (role === 'student') {
      await expect(page.getByRole('link', { name: 'Add candidate', exact: true })).toHaveCount(0);
    } else {
      await expect(page.getByRole('link', { name: 'Add candidate', exact: true })).toHaveAttribute('href', '/students?action=add');
    }
    const accessibility = await new AxeBuilder({ page }).analyze();
    expect(accessibility.violations.filter(item => ['critical', 'serious'].includes(item.impact))).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath(`${role}-dashboard.png`), fullPage: true });
  });
}

test('unassigned student search keeps its scope when searching and clearing', async ({ page }) => {
  await mockApi(page, { initialRole: 'admin' });
  await page.route('**/api/v1/students?**', async route => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get('unassigned')).toBe('true');
    expect(params.get('page')).toBe('1');
    if (!params.has('search')) return route.fallback();
    expect(params.get('search')).toBe('missing@example.com');
    await route.fulfill({ json: { data: [], meta: { pagination: { page: 1, limit: 20, total: 0, pages: 0 } } } });
  });
  await page.goto('/assign-candidates');
  await expect(page.getByText('Asha Patil', { exact: true }).filter({ visible: true })).toBeVisible();
  await page.getByLabel('Search unassigned students', { exact: true }).fill(' missing@example.com ');
  await expect(page.getByText('No matching unassigned students')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search unassigned students' }).click();
  await expect(page.getByText('Asha Patil', { exact: true }).filter({ visible: true })).toBeVisible();
});
