/**
 * Billing API Routes — RapidTriageME
 * 
 * POST /api/billing/checkout  → create Stripe checkout session
 * POST /api/billing/portal    → open Stripe billing portal
 * GET  /api/billing/status    → current subscription status
 */

import { Response } from 'express';
import { logger } from 'firebase-functions';
import stripeService, { PRICING_PLANS } from '../../services/stripe.service.js';
import { AuthenticatedRequest } from '../../middleware/auth.middleware.js';

// Tier → price ID mapping (resolved from env at runtime)
function getPriceId(tier: string, yearly = false): string | null {
  const plan = PRICING_PLANS.find(p => p.id === tier || p.tier === tier);
  if (!plan) return null;
  return yearly
    ? plan.stripePriceIdYearly ?? null
    : plan.stripePriceIdMonthly ?? null;
}

/**
 * POST /api/billing/checkout
 * Body: { tier: 'user'|'team', yearly?: boolean }
 */
export async function createCheckout(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = req.user?.userId;
  const email  = req.user?.email;

  if (!userId) {
    res.status(401).json({ success: false, error: 'Authentication required' });
    return;
  }

  const userEmail = email ?? 'unknown@user.com';
  const { tier, yearly = false } = req.body;

  if (!tier) {
    res.status(400).json({ success: false, error: 'Missing required field: tier' });
    return;
  }

  const priceId = getPriceId(tier, yearly);

  if (!priceId) {
    res.status(400).json({
      success: false,
      error: `No price configured for tier "${tier}" (yearly=${yearly}). Check Stripe env vars.`,
    });
    return;
  }

  const origin = req.headers.origin || 'https://rapidtriage.me';
  const successUrl = `${origin}/dashboard?checkout=success&tier=${tier}`;
  const cancelUrl  = `${origin}/billing?checkout=cancelled`;

  try {
    logger.info('Creating checkout session', { userId, tier, priceId, yearly });

    const session = await stripeService.createCheckoutSession(
      userId,
      userEmail,
      priceId,
      successUrl,
      cancelUrl,
    );

    res.status(200).json({ success: true, url: session.url, sessionId: session.sessionId });
  } catch (err: any) {
    logger.error('Checkout session failed', { userId, tier, error: err.message });
    res.status(500).json({ success: false, error: 'Failed to create checkout session' });
  }
}

/**
 * POST /api/billing/portal
 */
export async function openPortal(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = req.user?.userId;

  if (!userId) {
    res.status(401).json({ success: false, error: 'Authentication required' });
    return;
  }

  const portalOrigin  = req.headers.origin || 'https://rapidtriage.me';
  const returnUrl = `${portalOrigin}/billing`;

  try {
    logger.info('Opening billing portal', { userId });
    const { url } = await stripeService.createPortalSession(userId, returnUrl);
    res.status(200).json({ success: true, url });
  } catch (err: any) {
    logger.error('Portal session failed', { userId, error: err.message });
    res.status(500).json({ success: false, error: 'Failed to open billing portal' });
  }
}

/**
 * GET /api/billing/status
 */
export async function getBillingStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
  const userId = req.user?.userId;

  if (!userId) {
    res.status(401).json({ success: false, error: 'Authentication required' });
    return;
  }

  try {
    const subscription = await stripeService.getUserSubscription(userId);
    res.status(200).json({
      success: true,
      data: subscription ?? { tier: 'free', status: 'active', stripeSubscriptionId: null },
    });
  } catch (err: any) {
    logger.error('Billing status failed', { userId, error: err.message });
    res.status(500).json({ success: false, error: 'Failed to fetch billing status' });
  }
}
