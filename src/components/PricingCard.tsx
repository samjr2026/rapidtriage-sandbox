import React from 'react';

export interface PricingFeature {
  text: string;
  included: boolean;
}

export interface PricingCardProps {
  name: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  isYearly: boolean;
  features: PricingFeature[];
  ctaText: string;
  onCtaClick: () => void;
  isPopular?: boolean;
  perSeatLabel?: string;
  isEnterprise?: boolean;
  disabled?: boolean;
}

export const PricingCard: React.FC<PricingCardProps> = ({
  name,
  description,
  monthlyPrice,
  yearlyPrice,
  isYearly,
  features,
  ctaText,
  onCtaClick,
  isPopular = false,
  perSeatLabel,
  isEnterprise = false,
  disabled = false,
}) => {
  const currentPrice = isYearly ? yearlyPrice : monthlyPrice;
  const monthlySavings = isYearly ? monthlyPrice - yearlyPrice : 0;
  const yearlySavings = monthlySavings * 12;

  return (
    <div
      className={`relative flex flex-col rounded-2xl border p-8 transition-all duration-300 hover:-translate-y-1 ${
        isPopular
          ? 'border-transparent bg-gradient-to-b from-[#1a1a3e] to-[#0f0f2a] shadow-[0_0_40px_rgba(99,102,241,0.15)] hover:shadow-[0_0_60px_rgba(99,102,241,0.25)]'
          : 'border-[#1e293b] bg-[#111827] hover:border-[#334155] hover:shadow-[0_0_30px_rgba(99,102,241,0.08)]'
      }`}
    >
      {isPopular && (
        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
          <span className="rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-white">
            Most Popular
          </span>
        </div>
      )}

      <div className="mb-6">
        <h3 className="text-xl font-bold text-white">{name}</h3>
        <p className="mt-1 text-sm text-slate-400">{description}</p>
      </div>

      <div className="mb-6">
        {isEnterprise ? (
          <div className="flex items-baseline">
            <span className="text-4xl font-extrabold text-white">$199</span>
            <span className="ml-1 text-slate-400">/mo</span>
          </div>
        ) : (
          <div className="flex items-baseline">
            <span className="text-4xl font-extrabold text-white">
              ${currentPrice}
            </span>
            <span className="ml-1 text-slate-400">/mo</span>
          </div>
        )}

        {perSeatLabel && (
          <p className="mt-1 text-xs font-medium text-indigo-400">
            {perSeatLabel}
          </p>
        )}

        {isYearly && yearlySavings > 0 && !isEnterprise && (
          <p className="mt-1 text-xs font-medium text-emerald-400">
            Save ${yearlySavings.toFixed(0)}/year
          </p>
        )}
      </div>

      <ul className="mb-8 flex-1 space-y-3">
        {features.map((feature) => (
          <li key={feature.text} className="flex items-start gap-3">
            {feature.included ? (
              <svg
                className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M5 13l4 4L19 7"
                />
              </svg>
            ) : (
              <svg
                className="mt-0.5 h-5 w-5 flex-shrink-0 text-slate-600"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            )}
            <span
              className={
                feature.included ? 'text-sm text-slate-300' : 'text-sm text-slate-600'
              }
            >
              {feature.text}
            </span>
          </li>
        ))}
      </ul>

      <button
        onClick={onCtaClick}
        disabled={disabled}
        className={`w-full rounded-lg px-6 py-3 text-sm font-semibold transition-all duration-200 ${
          isPopular
            ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white hover:from-indigo-600 hover:to-purple-600 shadow-lg shadow-indigo-500/25'
            : name === 'Free'
              ? 'border border-[#334155] bg-transparent text-slate-300 hover:border-indigo-500/50 hover:text-white'
              : 'bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20'
        } disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {ctaText}
      </button>
    </div>
  );
};
