/**
 * API Routes HTTP Function
 * Main API endpoints for browser triage operations
 */

import { onRequest, HttpsOptions } from 'firebase-functions/v2/https';
import { Request, Response } from 'express';
import { getCorsHeaders } from '../../config/cors.config.js';
import { authMiddleware, AuthenticatedRequest } from '../../middleware/auth.middleware.js';
import { createRateLimiter } from '../../middleware/rateLimit.middleware.js';
import { screenshotService } from '../../services/screenshot.service.js';
import { sessionService } from '../../services/session.service.js';
import dashboardApi from './dashboard.js';
import connectApi from './connect.js';
import tokensApi from './tokens.js';
import * as billingApi from './billing.js';
import { RAPIDTRIAGE_API_TOKEN, JWT_SECRET, STRIPE_SECRET_KEY } from '../../config/secrets.js';
import { logger } from 'firebase-functions/v2';

/**
 * HTTP Function options
 */
const options: HttpsOptions = {
  region: 'us-central1',
  memory: '512MiB',
  timeoutSeconds: 120,
  minInstances: 0,
  maxInstances: 50,
  secrets: [RAPIDTRIAGE_API_TOKEN, JWT_SECRET, STRIPE_SECRET_KEY],
};

/**
 * Rate limiters for different endpoints
 */
const screenshotRateLimiter = createRateLimiter('screenshot');
const lighthouseRateLimiter = createRateLimiter('lighthouse');
const defaultRateLimiter = createRateLimiter('api');

/**
 * Handle API routes
 */
async function handleApiRequest(req: Request, res: Response): Promise<void> {
  const path = req.path.replace(/^\/api/, '') || '/';
  const method = req.method;

  try {
    // Check authentication for protected endpoints
    const authResult = await authMiddleware.verify(req);

    // Screenshot endpoints
    if (path === '/screenshot' || path === '/screenshots') {
      // Check rate limit
      const rateLimitResult = await screenshotRateLimiter.check(req);
      if (!rateLimitResult.allowed) {
        res.status(429).json({
          success: false,
          error: 'Rate limit exceeded',
          retryAfter: rateLimitResult.retryAfter,
        });
        return;
      }

      if (method === 'POST') {
        // Capture/store screenshot
        const { data, url, title, sessionId, project, tags, viewport } = req.body;

        if (!data || !url) {
          res.status(400).json({
            success: false,
            error: 'Screenshot data and URL are required',
          });
          return;
        }

        const result = await screenshotService.storeScreenshot({
          data,
          url,
          title: title || 'Untitled',
          userId: (req as AuthenticatedRequest).user?.userId,
          sessionId,
          project,
          tags,
          viewport,
        });

        res.status(201).json({
          success: true,
          data: result,
        });
        return;
      }

      if (method === 'GET') {
        // List screenshots
        const result = await screenshotService.listScreenshots({
          userId: (req as AuthenticatedRequest).user?.userId,
          sessionId: req.query.sessionId as string,
          project: req.query.project as string,
          limit: Math.min(Math.max(parseInt(req.query.limit as string || '20', 10) || 20, 1), 100),
          cursor: req.query.cursor as string,
        });

        res.status(200).json({
          success: true,
          data: result,
        });
        return;
      }
    }

    // Get specific screenshot
    if (path.match(/^\/screenshot\/[\w-]+$/) && method === 'GET') {
      const id = path.split('/').pop();
      if (!id) {
        res.status(400).json({ success: false, error: 'Screenshot ID required' });
        return;
      }

      const result = await screenshotService.getScreenshot(id);
      if (!result) {
        res.status(404).json({ success: false, error: 'Screenshot not found' });
        return;
      }

      res.status(200).json({ success: true, data: result });
      return;
    }

    // Delete screenshot
    if (path.match(/^\/screenshot\/[\w-]+$/) && method === 'DELETE') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }

      const id = path.split('/').pop();
      if (!id) {
        res.status(400).json({ success: false, error: 'Screenshot ID required' });
        return;
      }

      const deleted = await screenshotService.deleteScreenshot(
        id,
        (req as AuthenticatedRequest).user?.userId
      );

      res.status(200).json({ success: deleted, message: deleted ? 'Deleted' : 'Not found' });
      return;
    }

    // Console logs endpoint
    if (path === '/console-logs' && method === 'POST') {
      const { logs, sessionId, url } = req.body;

      if (!logs || !Array.isArray(logs)) {
        res.status(400).json({
          success: false,
          error: 'Logs array is required',
        });
        return;
      }

      if (logs.length > 10000) {
        res.status(400).json({ success: false, error: 'Too many log entries (max 10000)' });
        return;
      }

      // Update session log count
      if (sessionId) {
        await sessionService.updateSession(sessionId, {
          incrementConsole: logs.length,
        });
      }

      res.status(200).json({
        success: true,
        message: `${logs.length} console logs received`,
        sessionId,
      });
      return;
    }

    // Network logs endpoint
    if (path === '/network-logs' && method === 'POST') {
      const { logs, sessionId } = req.body;

      if (!logs || !Array.isArray(logs)) {
        res.status(400).json({
          success: false,
          error: 'Logs array is required',
        });
        return;
      }

      if (logs.length > 10000) {
        res.status(400).json({ success: false, error: 'Too many log entries (max 10000)' });
        return;
      }

      // Update session log count
      if (sessionId) {
        await sessionService.updateSession(sessionId, {
          incrementNetwork: logs.length,
        });
      }

      res.status(200).json({
        success: true,
        message: `${logs.length} network logs received`,
        sessionId,
      });
      return;
    }

    // Lighthouse audit endpoint
    if (path === '/lighthouse' && method === 'POST') {
      // Check rate limit
      const rateLimitResult = await lighthouseRateLimiter.check(req);
      if (!rateLimitResult.allowed) {
        res.status(429).json({
          success: false,
          error: 'Rate limit exceeded',
          retryAfter: rateLimitResult.retryAfter,
        });
        return;
      }

      const { url, categories = ['performance', 'accessibility'] } = req.body;

      if (!url) {
        res.status(400).json({
          success: false,
          error: 'URL is required',
        });
        return;
      }

      try {
        const parsed = new URL(url);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          res.status(400).json({ success: false, error: 'Only http and https URLs are allowed' });
          return;
        }
      } catch {
        res.status(400).json({ success: false, error: 'Invalid URL format' });
        return;
      }

      // Return simulated audit results
      // In production, this would connect to a browser automation service
      const scores: Record<string, number> = {};
      categories.forEach((cat: string) => {
        scores[cat] = Math.floor(70 + Math.random() * 30);
      });

      res.status(200).json({
        success: true,
        data: {
          url,
          scores,
          recommendations: [
            'Optimize image sizes',
            'Enable text compression',
            'Add proper heading hierarchy',
          ],
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    // Session management endpoints
    if (path === '/session' || path === '/sessions') {
      if (method === 'POST') {
        // Create new session
        const { type = 'browser', extensionId, browserInfo } = req.body;

        const session = await sessionService.createSession({
          type,
          userId: (req as AuthenticatedRequest).user?.userId,
          extensionId,
          browserInfo,
          ipAddress: req.ip || req.headers['x-forwarded-for'] as string,
          origin: req.headers.origin,
        });

        res.status(201).json({
          success: true,
          data: session,
        });
        return;
      }

      if (method === 'GET') {
        if (!authResult.authenticated) {
          res.status(401).json({ success: false, error: 'Authentication required' });
          return;
        }

        const sessions = await sessionService.getUserSessions(
          (req as AuthenticatedRequest).user?.userId || '',
          { activeOnly: req.query.active === 'true' }
        );

        res.status(200).json({
          success: true,
          data: sessions,
        });
        return;
      }
    }

    // Get/update specific session
    if (path.match(/^\/session\/[\w-]+$/)) {
      const sessionId = path.split('/').pop();
      if (!sessionId) {
        res.status(400).json({ success: false, error: 'Session ID required' });
        return;
      }

      if (method === 'GET') {
        const session = await sessionService.getSession(sessionId);
        if (!session) {
          res.status(404).json({ success: false, error: 'Session not found' });
          return;
        }
        res.status(200).json({ success: true, data: session });
        return;
      }

      if (method === 'PUT' || method === 'PATCH') {
        const session = await sessionService.touchSession(sessionId);
        res.status(200).json({ success: session, message: session ? 'Updated' : 'Not found' });
        return;
      }

      if (method === 'DELETE') {
        const ended = await sessionService.endSession(sessionId);
        res.status(200).json({ success: ended, message: ended ? 'Ended' : 'Not found' });
        return;
      }
    }

    // Triage report endpoint
    if (path === '/triage-report' && method === 'POST') {
      const { sessionId, includeScreenshot, includeLogs } = req.body;

      res.status(200).json({
        success: true,
        data: {
          id: `report-${Date.now()}`,
          sessionId,
          generatedAt: new Date().toISOString(),
          summary: {
            consoleErrors: 0,
            networkErrors: 0,
            performanceScore: 85,
          },
          recommendations: [
            'Fix console errors',
            'Optimize image loading',
          ],
        },
      });
      return;
    }

    // Navigate endpoint
    if (path === '/navigate' && method === 'POST') {
      const { url } = req.body;

      if (!url) {
        res.status(400).json({
          success: false,
          error: 'URL is required',
        });
        return;
      }

      try {
        const parsed = new URL(url);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          res.status(400).json({ success: false, error: 'Only http and https URLs are allowed' });
          return;
        }
      } catch {
        res.status(400).json({ success: false, error: 'Invalid URL format' });
        return;
      }

      res.status(200).json({
        success: true,
        message: `Navigation request received for ${url}`,
        note: 'Remote navigation requires browser connector',
      });
      return;
    }

    // Execute JavaScript endpoint
    if (path === '/execute-js' && method === 'POST') {
      const { code } = req.body;

      if (!code) {
        res.status(400).json({
          success: false,
          error: 'Code is required',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'JavaScript execution request received',
        note: 'Remote execution requires browser connector',
      });
      return;
    }

    // Inspect element endpoint
    if (path === '/inspect-element' && method === 'POST') {
      const { selector } = req.body;

      if (!selector) {
        res.status(400).json({
          success: false,
          error: 'Selector is required',
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: `Element inspection request for ${selector}`,
        note: 'Remote inspection requires browser connector',
      });
      return;
    }

    // ============================================
    // DASHBOARD ENDPOINTS
    // ============================================

    // Dashboard stats endpoint
    if (path === '/dashboard/stats' && method === 'GET') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      await dashboardApi.getDashboardStats(req as AuthenticatedRequest, res);
      return;
    }

    // Check if scan is allowed (usage limit)
    if (path === '/dashboard/check-scan' && method === 'GET') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      await dashboardApi.checkScanAllowed(req as AuthenticatedRequest, res);
      return;
    }

    // Billing history endpoint
    if (path === '/dashboard/billing-history' && method === 'GET') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      await dashboardApi.getBillingHistory(req as AuthenticatedRequest, res);
      return;
    }

    // Upcoming invoice endpoint
    if (path === '/dashboard/upcoming-invoice' && method === 'GET') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      await dashboardApi.getUpcomingInvoice(req as AuthenticatedRequest, res);
      return;
    }

    // ============================================
    // TOKEN USAGE ENDPOINTS
    // ============================================

    // Get token balance
    if (path === '/tokens/balance' && method === 'GET') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      await tokensApi.getTokenBalance(req as AuthenticatedRequest, res);
      return;
    }

    // Check operation allowance
    if (path.match(/^\/tokens\/check\/[\w-]+$/) && method === 'GET') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const operation = path.split('/').pop();
      if (!operation) {
        res.status(400).json({ success: false, error: 'Missing operation ID' });
        return;
      }
      (req as any).params = { operation };
      await tokensApi.checkOperation(req as AuthenticatedRequest, res);
      return;
    }

    // Consume tokens
    if (path === '/tokens/consume' && method === 'POST') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      await tokensApi.consumeTokens(req as AuthenticatedRequest, res);
      return;
    }

    // Get token usage history
    if (path === '/tokens/history' && method === 'GET') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      await tokensApi.getUsageHistory(req as AuthenticatedRequest, res);
      return;
    }

    // Get token pricing (public)
    if (path === '/tokens/pricing' && method === 'GET') {
      await tokensApi.getTokenPricing(req as AuthenticatedRequest, res);
      return;
    }

    // ============================================
    // STRIPE CONNECT ENDPOINTS
    // ============================================

    // Create connected account
    if (path === '/connect/accounts' && method === 'POST') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      await connectApi.createAccount(req as AuthenticatedRequest, res);
      return;
    }

    // Get my connected account
    if (path === '/connect/my-account' && method === 'GET') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      await connectApi.getMyAccount(req as AuthenticatedRequest, res);
      return;
    }

    // Get account onboarding link
    if (path.match(/^\/connect\/accounts\/[\w-]+\/onboarding$/) && method === 'POST') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const accountId = path.split('/')[3];
      (req as any).params = { accountId };
      await connectApi.getOnboardingLink(req as AuthenticatedRequest, res);
      return;
    }

    // Get account status
    if (path.match(/^\/connect\/accounts\/[\w-]+\/status$/) && method === 'GET') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const accountId = path.split('/')[3];
      (req as any).params = { accountId };
      await connectApi.getAccountStatus(req as AuthenticatedRequest, res);
      return;
    }

    // Create product on connected account
    if (path.match(/^\/connect\/accounts\/[\w-]+\/products$/) && method === 'POST') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const accountId = path.split('/')[3];
      (req as any).params = { accountId };
      await connectApi.createProduct(req as AuthenticatedRequest, res);
      return;
    }

    // Create subscription for connected account
    if (path.match(/^\/connect\/accounts\/[\w-]+\/subscribe$/) && method === 'POST') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const accountId = path.split('/')[3];
      (req as any).params = { accountId };
      await connectApi.createSubscription(req as AuthenticatedRequest, res);
      return;
    }

    // Get billing portal for connected account
    if (path.match(/^\/connect\/accounts\/[\w-]+\/billing-portal$/) && method === 'POST') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      const accountId = path.split('/')[3];
      (req as any).params = { accountId };
      await connectApi.getBillingPortal(req as AuthenticatedRequest, res);
      return;
    }

    // ============================================
    // STOREFRONT ENDPOINTS (Public)
    // ============================================

    // List products for storefront (public)
    if (path.match(/^\/connect\/storefront\/[\w-]+\/products$/) && method === 'GET') {
      const accountId = path.split('/')[3];
      (req as any).params = { accountId };
      await connectApi.listProducts(req, res);
      return;
    }

    // Create checkout session (public)
    if (path.match(/^\/connect\/storefront\/[\w-]+\/checkout$/) && method === 'POST') {
      const accountId = path.split('/')[3];
      (req as any).params = { accountId };
      await connectApi.createCheckout(req, res);
      return;
    }


    // ============================================
    // BILLING ENDPOINTS
    // ============================================

    // Create Stripe checkout session
    if (path === '/billing/checkout' && method === 'POST') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      await billingApi.createCheckout(req as AuthenticatedRequest, res);
      return;
    }

    // Open Stripe billing portal
    if (path === '/billing/portal' && method === 'POST') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      await billingApi.openPortal(req as AuthenticatedRequest, res);
      return;
    }

    // Get billing/subscription status
    if (path === '/billing/status' && method === 'GET') {
      if (!authResult.authenticated) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      await billingApi.getBillingStatus(req as AuthenticatedRequest, res);
      return;
    }

    // Route not found
    res.status(404).json({
      success: false,
      error: 'API endpoint not found',
      path,
    });
  } catch (error) {
    logger.error('API error:', error);
    res.status(500).json({
      success: false,
      error: 'An internal error occurred',
    });
  }
}

/**
 * API HTTP Function
 * Handles /api/* routes
 */
export const api = onRequest(options, async (request, response) => {
  // Handle CORS
  const origin = request.headers.origin;
  const corsHeaders = getCorsHeaders(origin);
  Object.entries(corsHeaders).forEach(([key, value]) => {
    response.set(key, value);
  });

  // Handle preflight
  if (request.method === 'OPTIONS') {
    response.status(204).send('');
    return;
  }

  await handleApiRequest(request, response);
});
