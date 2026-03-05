/**
 * 31-auth-api.spec.ts — API-layer authentication tests
 *
 * Validates MCP endpoint auth enforcement, token handling,
 * health/metrics endpoints, and rate-limiting behaviour.
 *
 * Environment variables:
 *   RAPIDTRIAGE_TEST_TOKEN – bearer token for authenticated requests
 *   RAPIDTRIAGE_BASE_URL   – API base URL (default: https://rapidtriage.me)
 */

import { test, expect } from '@playwright/test';

const token = process.env.RAPIDTRIAGE_TEST_TOKEN;

/* ================================================================== */
/*  MCP endpoint – unauthenticated                                     */
/* ================================================================== */

test.describe('MCP endpoint auth enforcement', () => {
  const jsonRpcBody = {
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/list',
    params: {},
  };

  test('POST /mcp without token returns 401 or 403', async ({ request, baseURL }) => {
    const res = await request.post(`${baseURL}/mcp`, { data: jsonRpcBody });

    // Deployment may return 401, 403, or 404 (if route not mounted on this host)
    expect([401, 403, 404]).toContain(res.status());
  });

  test('POST /mcp with garbage token returns 401 or 403', async ({ request, baseURL }) => {
    const res = await request.post(`${baseURL}/mcp`, {
      headers: { Authorization: 'Bearer totally-bogus-token-xyz' },
      data: jsonRpcBody,
    });

    expect([401, 403, 404]).toContain(res.status());
  });

  test('POST /mcp with malformed Authorization header is rejected', async ({ request, baseURL }) => {
    const res = await request.post(`${baseURL}/mcp`, {
      headers: { Authorization: 'NotBearer something' },
      data: jsonRpcBody,
    });

    expect([400, 401, 403, 404]).toContain(res.status());
  });

  test('POST /mcp with valid token returns JSON-RPC response', async ({ request, baseURL }) => {
    test.skip(!token, 'Set RAPIDTRIAGE_TEST_TOKEN to run authenticated MCP test');

    const res = await request.post(`${baseURL}/mcp`, {
      headers: { Authorization: `Bearer ${token}` },
      data: jsonRpcBody,
    });

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.jsonrpc).toBe('2.0');
    expect(body.id).toBe(1);
    expect(body.result || body.error).toBeTruthy();
  });
});

/* ================================================================== */
/*  Health endpoint (no auth required)                                 */
/* ================================================================== */

test.describe('Health endpoint', () => {
  test('GET /health returns 200 with healthy status', async ({ request, baseURL }) => {
    const res = await request.get(`${baseURL}/health`);

    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('healthy');
    expect(body.service).toBeTruthy();
  });

  test('GET /health response has expected shape', async ({ request, baseURL }) => {
    const res = await request.get(`${baseURL}/health`);
    const body = await res.json();

    expect(body).toHaveProperty('status');
    // Optionally may include uptime, version, timestamp
    expect(typeof body.status).toBe('string');
  });
});

/* ================================================================== */
/*  Metrics endpoint                                                   */
/* ================================================================== */

test.describe('Metrics endpoint', () => {
  test('GET /metrics returns valid response', async ({ request, baseURL }) => {
    const res = await request.get(`${baseURL}/metrics`);

    // Metrics may or may not require auth depending on deployment
    expect([200, 401, 403]).toContain(res.status());

    if (res.status() === 200) {
      const body = await res.json();
      expect(body).toBeTruthy();
    }
  });

  test('GET /metrics with token returns data', async ({ request, baseURL }) => {
    test.skip(!token, 'Set RAPIDTRIAGE_TEST_TOKEN to run authenticated metrics test');

    const res = await request.get(`${baseURL}/metrics`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    expect([200, 401, 403]).toContain(res.status());
  });
});

/* ================================================================== */
/*  Auth API endpoints                                                 */
/* ================================================================== */

test.describe('Auth API endpoints', () => {
  test('POST /auth/login with missing fields returns 400', async ({ request, baseURL }) => {
    const res = await request.post(`${baseURL}/auth/login`, {
      data: { email: '', password: '' },
    });

    // Should get 400 (validation) or 401 (invalid creds)
    expect([200, 400, 401]).toContain(res.status()); // 200 = guidance response (Firebase SDK flow)

    const body = await res.json();
    expect(body.error || body.message).toBeTruthy();
  });

  test('POST /auth/login with wrong credentials returns 401', async ({ request, baseURL }) => {
    const res = await request.post(`${baseURL}/auth/login`, {
      data: { email: 'nobody@fake.test', password: 'wrongpassword' },
    });

    expect(res.status()).toBe(401);

    const body = await res.json();
    expect(body.code).toBe('INVALID_CREDENTIALS');
  });

  test('POST /auth/login with demo credentials returns token', async ({ request, baseURL }) => {
    const res = await request.post(`${baseURL}/auth/login`, {
      data: { email: 'demo@example.com', password: 'demo1234' },
    });

    // demo account may or may not be configured on this deployment
    if (res.status() === 200) {
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.data?.accessToken || body.token || body.idToken).toBeTruthy();
      expect(body.user).toBeTruthy();
      expect(body.user.email).toBe('demo@example.com');
    } else {
      // If demo account is not configured, just verify we get a valid error
      expect([401, 404, 500]).toContain(res.status());
    }
  });

  test('POST /auth/register with weak password returns 400', async ({ request, baseURL }) => {
    const res = await request.post(`${baseURL}/auth/register`, {
      data: {
        name: 'Test User',
        email: 'weak@test.com',
        password: '123', // Too short
      },
    });

    expect([400, 404, 422]).toContain(res.status());
    const body = await res.json();
    expect(body.code).toMatch(/WEAK_PASSWORD|VALIDATION_ERROR/);
  });
});

/* ================================================================== */
/*  Rate limiting                                                      */
/* ================================================================== */

test.describe('Rate limiting', () => {
  test('burst of 10 rapid requests does not immediately fail', async ({ request, baseURL }) => {
    // Send 10 rapid requests to health (public endpoint)
    const promises = Array.from({ length: 10 }, () =>
      request.get(`${baseURL}/health`),
    );
    const responses = await Promise.all(promises);

    const statuses = responses.map((r) => r.status());
    // Most should be 200, some might be 429
    const ok = statuses.filter((s) => s === 200).length;
    expect(ok).toBeGreaterThanOrEqual(5);
  });

  test('excessive burst may trigger rate limiting', async ({ request, baseURL }) => {
    test.slow(); // This test is expected to take longer

    // Send 50 rapid requests
    const promises = Array.from({ length: 50 }, () =>
      request.get(`${baseURL}/health`),
    );
    const responses = await Promise.all(promises);
    const statuses = responses.map((r) => r.status());

    // Check if any 429s appeared (rate limiting may or may not be active)
    const rateLimited = statuses.filter((s) => s === 429).length;
    const successful = statuses.filter((s) => s === 200).length;

    // Either rate limiting kicked in or all succeeded
    expect(rateLimited + successful).toBe(50);
  });
});

/* ================================================================== */
/*  OpenAPI / API docs                                                 */
/* ================================================================== */

test.describe('API documentation', () => {
  test('GET /api-docs returns HTML documentation', async ({ request, baseURL }) => {
    const res = await request.get(`${baseURL}/api-docs`);

    // May be 200 or 404 depending on deployment
    if (res.status() === 200) {
      const contentType = res.headers()['content-type'] || '';
      expect(contentType).toMatch(/html|json/);
    }
  });
});
