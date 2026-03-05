import React, { useState, useCallback } from 'react';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { PricingCard, PricingFeature } from '../components/PricingCard';

interface Plan {
  name: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  features: PricingFeature[];
  ctaText: string;
  perSeatLabel?: string;
  isPopular?: boolean;
  isEnterprise?: boolean;
  priceEnvVar?: string;
}

const PLANS: Plan[] = [
  {
    name: 'Free',
    description: 'Get started with basic scans',
    monthlyPrice: 0,
    yearlyPrice: 0,
    ctaText: 'Get Started Free',
    features: [
      { text: '10 scans per month', included: true },
      { text: '1 user', included: true },
      { text: 'Basic accessibility checks', included: true },
      { text: 'Email support', included: true },
      { text: 'Lighthouse audits', included: false },
      { text: 'API access', included: false },
      { text: 'Team dashboard', included: false },
    ],
  },
  {
    name: 'Pro',
    description: 'For individual developers',
    monthlyPrice: 19,
    yearlyPrice: 15.20,
    ctaText: 'Start Pro Trial',
    priceEnvVar: 'VITE_STRIPE_PRO_PRICE_ID',
    features: [
      { text: 'Unlimited scans', included: true },
      { text: '1 user', included: true },
      { text: 'Full accessibility reports', included: true },
      { text: 'Lighthouse integration', included: true },
      { text: 'Export reports', included: true },
      { text: 'Priority support', included: true },
      { text: 'Team dashboard', included: false },
    ],
  },
  {
    name: 'Team',
    description: 'For development teams',
    monthlyPrice: 49,
    yearlyPrice: 39.20,
    ctaText: 'Start Team Trial',
    isPopular: true,
    perSeatLabel: 'per seat',
    priceEnvVar: 'VITE_STRIPE_TEAM_PRICE_ID',
    features: [
      { text: 'Unlimited scans', included: true },
      { text: '5 users included', included: true },
      { text: 'Everything in Pro', included: true },
      { text: 'Team dashboard', included: true },
      { text: 'API access', included: true },
      { text: 'Slack integration', included: true },
      { text: 'SSO', included: false },
    ],
  },
  {
    name: 'Enterprise',
    description: 'For large organizations',
    monthlyPrice: 199,
    yearlyPrice: 159.20,
    ctaText: 'Contact Sales',
    isEnterprise: true,
    perSeatLabel: 'per seat',
    features: [
      { text: 'Unlimited scans', included: true },
      { text: 'Custom users', included: true },
      { text: 'Everything in Team', included: true },
      { text: 'SSO integration', included: true },
      { text: 'Custom integrations', included: true },
      { text: 'Dedicated support', included: true },
      { text: 'SLA guarantee', included: true },
    ],
  },
];

const STRIPE_PRICE_IDS: Record<string, string | undefined> = {
  VITE_STRIPE_PRO_PRICE_ID: import.meta.env.VITE_STRIPE_PRO_PRICE_ID,
  VITE_STRIPE_TEAM_PRICE_ID: import.meta.env.VITE_STRIPE_TEAM_PRICE_ID,
  VITE_STRIPE_ENTERPRISE_PRICE_ID: import.meta.env.VITE_STRIPE_ENTERPRISE_PRICE_ID,
};

export const PricingPage: React.FC = () => {
  const [isYearly, setIsYearly] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);

  const handleCheckout = useCallback(async (plan: Plan) => {
    if (plan.name === 'Free') {
      window.location.href = '/register';
      return;
    }

    if (plan.name === 'Enterprise') {
      window.location.href = 'mailto:admin@yarlis.com?subject=RapidTriageME Enterprise Inquiry';
      return;
    }

    if (!plan.priceEnvVar) return;

    const priceId = STRIPE_PRICE_IDS[plan.priceEnvVar];
    if (!priceId) return;

    setLoading(plan.name);

    try {
      const functions = getFunctions();
      const createCheckoutSession = httpsCallable<
        { priceId: string; successUrl: string; cancelUrl: string },
        { sessionId: string; url: string }
      >(functions, 'createCheckoutSession');

      const result = await createCheckoutSession({
        priceId,
        successUrl: `${window.location.origin}/dashboard?checkout=success`,
        cancelUrl: `${window.location.origin}/pricing`,
      });

      window.location.href = result.data.url;
    } catch (err) {
      console.error('Checkout failed:', err);
    } finally {
      setLoading(null);
    }
  }, []);

  const getCtaText = (plan: Plan): string => {
    if (loading === plan.name) return 'Redirecting...';
    if (plan.priceEnvVar && !STRIPE_PRICE_IDS[plan.priceEnvVar]) {
      return 'Coming Soon';
    }
    return plan.ctaText;
  };

  const isDisabled = (plan: Plan): boolean => {
    if (loading !== null) return true;
    if (plan.priceEnvVar && !STRIPE_PRICE_IDS[plan.priceEnvVar]) return true;
    return false;
  };

  return (
    <div className="min-h-screen bg-[#0a0a0f]">
      {/* Header */}
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-24 text-center sm:px-6 lg:px-8">
        <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
          Simple, Transparent{' '}
          <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
            Pricing
          </span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-400">
          Start free. Upgrade as your team grows. All plans include a 14-day trial.
        </p>

        {/* Monthly / Yearly Toggle */}
        <div className="mt-10 flex items-center justify-center gap-4">
          <span
            className={`text-sm font-medium ${
              !isYearly ? 'text-white' : 'text-slate-500'
            }`}
          >
            Monthly
          </span>

          <button
            onClick={() => setIsYearly(!isYearly)}
            className={`relative inline-flex h-7 w-14 items-center rounded-full transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-[#0a0a0f] ${
              isYearly ? 'bg-indigo-500' : 'bg-slate-700'
            }`}
            aria-label="Toggle annual billing"
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform duration-300 ${
                isYearly ? 'translate-x-8' : 'translate-x-1'
              }`}
            />
          </button>

          <span
            className={`text-sm font-medium ${
              isYearly ? 'text-white' : 'text-slate-500'
            }`}
          >
            Yearly
          </span>

          {isYearly && (
            <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
              Save 20%
            </span>
          )}
        </div>
      </div>

      {/* Pricing Cards Grid */}
      <div className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((plan) => (
            <PricingCard
              key={plan.name}
              name={plan.name}
              description={plan.description}
              monthlyPrice={plan.monthlyPrice}
              yearlyPrice={plan.yearlyPrice}
              isYearly={isYearly}
              features={plan.features}
              ctaText={getCtaText(plan)}
              onCtaClick={() => handleCheckout(plan)}
              isPopular={plan.isPopular}
              perSeatLabel={plan.perSeatLabel}
              isEnterprise={plan.isEnterprise}
              disabled={isDisabled(plan)}
            />
          ))}
        </div>

        {/* FAQ / Bottom Section */}
        <div className="mt-20 text-center">
          <p className="text-slate-500">
            All paid plans include a 14-day free trial. No credit card required to start.
          </p>
          <p className="mt-2 text-slate-600">
            Need a custom plan?{' '}
            <a
              href="mailto:admin@yarlis.com"
              className="text-indigo-400 underline decoration-indigo-400/30 hover:text-indigo-300 hover:decoration-indigo-300"
            >
              Contact our sales team
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default PricingPage;
