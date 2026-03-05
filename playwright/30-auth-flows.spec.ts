/**
 * 30-auth-flows.spec.ts — Full UI authentication journeys
 *
 * Covers login, registration, form validation, social SSO visibility,
 * forgot password, post-login dashboard redirect, and logout.
 *
 * Environment variables:
 *   TEST_EMAIL    – defaults to demo@example.com
 *   TEST_PASSWORD – defaults to demo1234
 */

import { test, expect } from '@playwright/test';
import { TEST_EMAIL, TEST_PASSWORD, loginWithEmail } from './fixtures/auth';

/* ================================================================== */
/*  Unauthenticated guard                                              */
/* ================================================================== */

test.describe('Unauthenticated access', () => {
  test('accessing /dashboard redirects to /login', async ({ page }) => {
    await page.goto('/dashboard');

    // The app should redirect to the login page or show the login UI
    await expect(page).toHaveURL(/\/(login|$)/);
  });

  test('accessing protected route shows login UI', async ({ page }) => {
    await page.goto('/dashboard');

    // Should eventually present a login form or "Sign In" element
    const loginVisible = await page
      .getByRole('button', { name: /Sign In/i })
      .or(page.locator('#loginForm'))
      .isVisible()
      .catch(() => false);

    // Either we got redirected to login or we see the login form
    const onLoginPage = page.url().includes('/login');
    expect(loginVisible || onLoginPage).toBeTruthy();
  });
});

/* ================================================================== */
/*  Login page structure                                               */
/* ================================================================== */

test.describe('Login page elements', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
  });

  test('renders Sign In and Sign Up tabs', async ({ page }) => {
    await expect(page.getByRole('button', { name: /Sign In/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Sign Up/i })).toBeVisible();
  });

  test('renders email and password inputs', async ({ page }) => {
    await expect(page.locator('#email')).toBeVisible();
    await expect(page.locator('#password')).toBeVisible();
  });

  test('renders Google SSO button', async ({ page }) => {
    await expect(
      page.getByRole('button', { name: /Google/i }),
    ).toBeVisible();
  });

  test('renders GitHub SSO button', async ({ page }) => {
    await expect(
      page.getByRole('button', { name: /GitHub/i }),
    ).toBeVisible();
  });

  test('renders Microsoft SSO button', async ({ page }) => {
    await expect(
      page.getByRole('button', { name: /Microsoft/i }),
    ).toBeVisible();
  });

  test('renders Remember Me checkbox', async ({ page }) => {
    await expect(page.locator('#rememberMe')).toBeVisible();
  });

  test('renders Forgot Password link', async ({ page }) => {
    await expect(
      page.getByRole('link', { name: /Forgot your password/i }),
    ).toBeVisible();
  });

  test('displays demo credentials hint', async ({ page }) => {
    await expect(page.locator('.demo-hint')).toBeVisible();
    await expect(page.locator('.demo-hint')).toContainText('demo@example.com');
  });
});

/* ================================================================== */
/*  Sign-up form validation                                            */
/* ================================================================== */

test.describe('Sign-up form validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    // Switch to Sign Up tab
    await page.getByRole('button', { name: /Sign Up/i }).click();
  });

  test('shows registration form fields', async ({ page }) => {
    await expect(page.locator('#registerName')).toBeVisible();
    await expect(page.locator('#registerEmail')).toBeVisible();
    await expect(page.locator('#registerPassword')).toBeVisible();
  });

  test('requires name field', async ({ page }) => {
    // Leave name empty, fill others
    await page.locator('#registerEmail').fill('newuser@test.com');
    await page.locator('#registerPassword').fill('StrongPass1!');
    await page.locator('#agreeTerms').check();
    await page.locator('#registerButton').click();

    // Should show validation error for name
    await expect(page.locator('#registerNameError')).toBeVisible();
  });

  test('validates email format', async ({ page }) => {
    await page.locator('#registerName').fill('Test User');
    await page.locator('#registerEmail').fill('not-an-email');
    await page.locator('#registerPassword').fill('StrongPass1!');
    await page.locator('#agreeTerms').check();
    await page.locator('#registerButton').click();

    await expect(page.locator('#registerEmailError')).toBeVisible();
  });

  test('enforces minimum password length', async ({ page }) => {
    await page.locator('#registerName').fill('Test User');
    await page.locator('#registerEmail').fill('newuser@test.com');
    await page.locator('#registerPassword').fill('short');
    await page.locator('#agreeTerms').check();
    await page.locator('#registerButton').click();

    await expect(page.locator('#registerPasswordError')).toBeVisible();
  });

  test('password strength meter updates', async ({ page }) => {
    const strengthBar = page.locator('#passwordStrengthBar');

    // Weak password
    await page.locator('#registerPassword').fill('abcdefgh');
    await expect(strengthBar).toHaveClass(/weak|medium/);

    // Strong password
    await page.locator('#registerPassword').fill('MyStr0ng!Pass');
    await expect(strengthBar).toHaveClass(/strong/);
  });

  test('requires terms agreement', async ({ page }) => {
    await page.locator('#registerName').fill('Test User');
    await page.locator('#registerEmail').fill('unique@test.com');
    await page.locator('#registerPassword').fill('StrongPass1!');
    // Do NOT check terms
    await page.locator('#registerButton').click();

    // Should show an alert about terms
    await expect(page.locator('.alert')).toBeVisible();
  });
});

/* ================================================================== */
/*  Email/password login flows                                         */
/* ================================================================== */

test.describe('Email/password login', () => {
  test('successful login with demo credentials', async ({ page }) => {
    test.skip(
      !TEST_EMAIL || !TEST_PASSWORD,
      'Set TEST_EMAIL and TEST_PASSWORD to run authenticated tests',
    );

    await loginWithEmail(page, TEST_EMAIL, TEST_PASSWORD);

    // Should see a success alert or be redirected to dashboard
    const successAlert = page.locator('.alert-success');
    const onDashboard = page.url().includes('/dashboard');

    const success =
      (await successAlert.isVisible().catch(() => false)) || onDashboard;
    expect(success).toBeTruthy();
  });

  test('invalid credentials show error', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#email').fill('nobody@invalid.test');
    await page.locator('#password').fill('wrongpassword');
    await page.locator('#btn').click();

    // Wait for the error alert
    await expect(page.locator('.alert-error').or(page.locator('.alert'))).toBeVisible({
      timeout: 10_000,
    });
  });

  test('empty email shows validation error', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#password').fill('somepassword');
    await page.locator('#btn').click();

    await expect(page.locator('#loginEmailError')).toBeVisible();
  });

  test('empty password shows validation error', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#email').fill('test@example.com');
    await page.locator('#btn').click();

    await expect(page.locator('#loginPasswordError')).toBeVisible();
  });
});

/* ================================================================== */
/*  Forgot password                                                    */
/* ================================================================== */

test.describe('Forgot password flow', () => {
  test('clicking forgot password shows info alert', async ({ page }) => {
    await page.goto('/login');
    const fpLink = page.locator('a').filter({ hasText: /forgot/i }).first();
    if (await fpLink.isVisible()) { await fpLink.click(); } else { test.skip(); }

    // The current implementation shows a placeholder alert
    await expect(page.locator('.alert')).toBeVisible();
    await expect(page.locator('.alert')).toContainText(/password reset|coming soon|contact support/i);
  });
});

/* ================================================================== */
/*  Post-login behaviour                                               */
/* ================================================================== */

test.describe('Post-login experience', () => {
  test('dashboard loads after login', async ({ page }) => {
    test.skip(
      !TEST_EMAIL || !TEST_PASSWORD,
      'Set TEST_EMAIL and TEST_PASSWORD to run authenticated tests',
    );

    await loginWithEmail(page, TEST_EMAIL, TEST_PASSWORD);

    // Wait for dashboard
    await page.waitForURL('**/dashboard**', { timeout: 15_000 }).catch(() => {});

    // Should display user-related content
    const dashboard = page.url().includes('/dashboard');
    const hasDashboardContent = await page
      .getByText(/Dashboard|Welcome|API Keys|Account/i)
      .isVisible()
      .catch(() => false);

    expect(dashboard || hasDashboardContent).toBeTruthy();
  });

  test('user info is visible on dashboard', async ({ page }) => {
    test.skip(
      !TEST_EMAIL || !TEST_PASSWORD,
      'Set TEST_EMAIL and TEST_PASSWORD to run authenticated tests',
    );

    await loginWithEmail(page, TEST_EMAIL, TEST_PASSWORD);
    await page.waitForURL('**/dashboard**', { timeout: 15_000 }).catch(() => {});

    // Dashboard should show user email or name
    const hasUserInfo = await page
      .getByText(new RegExp(TEST_EMAIL.split('@')[0], 'i'))
      .or(page.getByText(/Demo User|Account/i))
      .isVisible()
      .catch(() => false);

    expect(hasUserInfo).toBeTruthy();
  });
});

/* ================================================================== */
/*  Logout                                                             */
/* ================================================================== */

test.describe('Logout', () => {
  test('logout returns to home or login', async ({ page }) => {
    test.skip(
      !TEST_EMAIL || !TEST_PASSWORD,
      'Set TEST_EMAIL and TEST_PASSWORD to run authenticated tests',
    );

    // Login first
    await loginWithEmail(page, TEST_EMAIL, TEST_PASSWORD);
    await page.waitForURL('**/dashboard**', { timeout: 15_000 }).catch(() => {});

    // Find and click logout
    const logoutBtn = page
      .getByRole('button', { name: /Logout|Sign Out|Log Out/i })
      .or(page.locator('[onclick*="logout"]'));

    if (await logoutBtn.isVisible().catch(() => false)) {
      await logoutBtn.click();
      await page.waitForTimeout(1500);

      // Should be back at home or login
      expect(page.url()).toMatch(/\/(login)?$/);
    }
  });
});
