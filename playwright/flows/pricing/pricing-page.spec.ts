import { test, expect } from '@playwright/test';

test.describe('Pricing Page (/pricing.html)', () => {
  test('pricing page loads (200)', async ({ page }) => {
    const res = await page.goto('/pricing.html');
    expect(res?.status()).toBe(200);
  });

  test('Free tier is visible', async ({ page }) => {
    await page.goto('/pricing.html');
    await expect(page.getByText('Free', { exact: false }).first()).toBeVisible();
  });

  test('Pro tier shows per-seat pricing', async ({ page }) => {
    await page.goto('/pricing.html');
    await expect(page.getByText('Pro').first()).toBeVisible();
    await expect(page.getByText('$15').first()).toBeVisible();
  });

  test('Team tier shows bulk seat pricing', async ({ page }) => {
    await page.goto('/pricing.html');
    await expect(page.getByText('Team').first()).toBeVisible();
    await expect(page.getByText('$12').first()).toBeVisible();
  });

  test('annual billing toggle exists', async ({ page }) => {
    await page.goto('/pricing.html');
    const toggle = page.locator('#billing-toggle, button:has-text("Annual"), input[type="checkbox"]').first();
    await expect(toggle).toBeVisible();
  });

  test('compare table renders', async ({ page }) => {
    await page.goto('/pricing.html');
    await expect(page.locator('table').first()).toBeVisible();
  });

  test('Pro CTA links to signup', async ({ page }) => {
    await page.goto('/pricing.html');
    const proLink = page.locator('a[href*="signup"], a[href*="pro"]').first();
    await expect(proLink).toBeVisible();
  });
});
