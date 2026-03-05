import React, { useState, useEffect, useCallback } from 'react';
import { CodeBlock } from '../components/CodeBlock';

/* ─── Nav ──────────────────────────────────────────────────── */

const NAV_LINKS = [
  { label: 'Features', href: '#features' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'Docs', href: '/api-docs' },
  { label: 'GitHub', href: 'https://github.com/siri1410/smartrapidtriage' },
];

const Nav: React.FC = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav
      className={`fixed left-0 right-0 top-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'border-b border-[#1e293b] bg-[#0a0a0f]/90 backdrop-blur-xl'
          : 'bg-transparent'
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <a href="#" className="flex items-center gap-2 text-lg font-bold text-white">
          <span className="text-xl">&#x1F50D;</span> RapidTriageME
        </a>

        {/* Desktop links */}
        <div className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-sm font-medium text-slate-400 transition-colors hover:text-white"
            >
              {link.label}
            </a>
          ))}
          <a
            href="https://github.com/siri1410/smartrapidtriage"
            className="rounded-lg bg-[#3b82f6] px-5 py-2 text-sm font-semibold text-white transition-all hover:bg-[#2563eb] hover:shadow-lg hover:shadow-blue-500/25"
          >
            Install Free
          </a>
        </div>

        {/* Mobile hamburger */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="flex flex-col gap-1.5 md:hidden"
          aria-label="Toggle menu"
        >
          <span className={`block h-0.5 w-6 bg-white transition-transform ${mobileOpen ? 'translate-y-2 rotate-45' : ''}`} />
          <span className={`block h-0.5 w-6 bg-white transition-opacity ${mobileOpen ? 'opacity-0' : ''}`} />
          <span className={`block h-0.5 w-6 bg-white transition-transform ${mobileOpen ? '-translate-y-2 -rotate-45' : ''}`} />
        </button>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="border-t border-[#1e293b] bg-[#0a0a0f]/95 px-6 py-4 backdrop-blur-xl md:hidden">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block py-3 text-sm font-medium text-slate-400 hover:text-white"
            >
              {link.label}
            </a>
          ))}
          <a
            href="https://github.com/siri1410/smartrapidtriage"
            className="mt-3 block rounded-lg bg-[#3b82f6] px-5 py-2.5 text-center text-sm font-semibold text-white"
          >
            Install Free
          </a>
        </div>
      )}
    </nav>
  );
};

/* ─── Hero ─────────────────────────────────────────────────── */

const Hero: React.FC = () => (
  <section className="relative overflow-hidden px-6 pb-20 pt-32 md:pt-40">
    {/* Dot grid background */}
    <div
      className="pointer-events-none absolute inset-0 opacity-[0.03]"
      style={{
        backgroundImage: 'radial-gradient(circle, #ffffff 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }}
    />
    {/* Gradient glow */}
    <div className="pointer-events-none absolute left-1/2 top-0 h-[600px] w-[900px] -translate-x-1/2 opacity-20 blur-3xl"
      style={{ background: 'radial-gradient(ellipse, #3b82f6, #8b5cf6 40%, transparent 70%)' }}
    />

    <div className="relative mx-auto max-w-5xl text-center">
      <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
        <span className="bg-gradient-to-r from-[#3b82f6] via-[#8b5cf6] to-[#3b82f6] bg-[length:200%_auto] bg-clip-text text-transparent animate-[gradient_3s_linear_infinite]">
          Debug Faster.
        </span>
        <br />
        <span className="text-white">Triage Smarter.</span>
        <br />
        <span className="text-white">Ship with Confidence.</span>
      </h1>

      <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-400 md:text-xl">
        MCP-native browser triage platform that brings real-time debugging context directly into
        Claude Code, Cursor, and Copilot — eliminating context switching during debugging.
      </p>

      <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
        <a
          href="https://github.com/siri1410/smartrapidtriage"
          className="group flex items-center gap-2 rounded-xl bg-[#3b82f6] px-7 py-3.5 text-sm font-semibold text-white transition-all hover:bg-[#2563eb] hover:shadow-xl hover:shadow-blue-500/25"
        >
          Install Free
          <span className="inline-block transition-transform group-hover:translate-x-1">&rarr;</span>
          <code className="ml-1 rounded bg-white/10 px-2 py-0.5 text-xs font-normal">
            npm i @rapidtriageme/mcp
          </code>
        </a>
        <a
          href="https://github.com/siri1410/smartrapidtriage"
          className="rounded-xl border border-[#1e293b] px-7 py-3.5 text-sm font-semibold text-slate-300 transition-all hover:border-[#3b82f6]/50 hover:text-white"
        >
          View on GitHub
        </a>
      </div>

      {/* Social proof */}
      <div className="mt-10 flex flex-wrap items-center justify-center gap-4 text-sm text-slate-500">
        <span className="rounded-full border border-[#1e293b] bg-[#111118] px-4 py-1.5">v2.1.0</span>
        <span className="rounded-full border border-[#1e293b] bg-[#111118] px-4 py-1.5">MCP Native</span>
        <span className="rounded-full border border-[#1e293b] bg-[#111118] px-4 py-1.5">
          Works with Claude Code + Cursor + Copilot
        </span>
      </div>

      {/* Hero code snippet */}
      <div className="mx-auto mt-12 max-w-lg">
        <CodeBlock
          code={`npm install @rapidtriageme/mcp\n# Add to claude_desktop_config.json or .cursor/mcp.json`}
        />
      </div>
    </div>
  </section>
);

/* ─── Problem/Solution ─────────────────────────────────────── */

const PROBLEMS = [
  {
    problem: 'Context switching kills flow',
    solution: 'One-click triage in your IDE',
  },
  {
    problem: 'Browser errors disconnected from code',
    solution: 'Real-time DevTools \u2192 MCP bridge',
  },
  {
    problem: 'Manual copy-paste debugging',
    solution: 'AI-ready structured context, instantly',
  },
];

const ProblemSolution: React.FC = () => (
  <section className="px-6 py-24">
    <div className="mx-auto max-w-6xl">
      <h2 className="mb-16 text-center text-3xl font-bold text-white sm:text-4xl">
        The Problem with Browser Debugging
      </h2>
      <div className="grid gap-6 md:grid-cols-3">
        {PROBLEMS.map(({ problem, solution }) => (
          <div
            key={problem}
            className="group rounded-2xl border border-[#1e293b] bg-[#111118] p-8 transition-all duration-300 hover:border-[#3b82f6]/30 hover:shadow-lg hover:shadow-blue-500/5"
          >
            <div className="mb-6 flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-red-500/10 text-xs text-red-400">
                &#x2717;
              </span>
              <p className="text-base font-medium text-slate-400">{problem}</p>
            </div>
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-xs text-emerald-400">
                &#x2713;
              </span>
              <p className="text-base font-semibold text-white">{solution}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
);

/* ─── How It Works ─────────────────────────────────────────── */

const STEPS = [
  {
    step: 1,
    title: 'Install MCP Server',
    description: 'One command to install the RapidTriageME MCP server.',
    code: 'npm install @rapidtriageme/mcp',
  },
  {
    step: 2,
    title: 'Add to Your IDE Config',
    description: 'Drop the config into Claude Code, Cursor, or any MCP-compatible client.',
    code: `// claude_desktop_config.json
{
  "mcpServers": {
    "rapidtriage": {
      "command": "npx",
      "args": ["@rapidtriageme/mcp"]
    }
  }
}`,
  },
  {
    step: 3,
    title: 'Triage from Browser',
    description: 'Trigger triage from your browser — context flows directly to your AI assistant.',
    code: '# Browser → Extension → MCP → Claude Code\n# Zero copy-paste. Zero context switching.',
  },
];

const HowItWorks: React.FC = () => (
  <section className="px-6 py-24" id="how-it-works">
    <div className="mx-auto max-w-5xl">
      <h2 className="mb-4 text-center text-3xl font-bold text-white sm:text-4xl">
        How It Works
      </h2>
      <p className="mx-auto mb-16 max-w-xl text-center text-slate-400">
        Three steps to bring browser debugging context into your AI-powered IDE.
      </p>

      <div className="space-y-12">
        {STEPS.map(({ step, title, description, code }) => (
          <div
            key={step}
            className="flex flex-col gap-6 md:flex-row md:items-start"
          >
            <div className="flex flex-shrink-0 items-start gap-4 md:w-80">
              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6] text-sm font-bold text-white">
                {step}
              </span>
              <div>
                <h3 className="text-lg font-semibold text-white">{title}</h3>
                <p className="mt-1 text-sm text-slate-400">{description}</p>
              </div>
            </div>
            <div className="flex-1">
              <CodeBlock code={code} language={step === 2 ? 'json' : 'bash'} />
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
);

/* ─── Features Grid ────────────────────────────────────────── */

const FEATURES = [
  {
    icon: '\u{1F50C}',
    title: 'MCP Native',
    description: 'Works with Claude Code, Cursor, Copilot out of the box. No plugins, no wrappers.',
  },
  {
    icon: '\u26A1',
    title: 'Real-time',
    description: 'Live browser context streams to your IDE. No manual copy-paste ever again.',
  },
  {
    icon: '\u{1F50D}',
    title: '14 MCP Tools',
    description: 'Full triage suite: console logs, network requests, DOM state, performance metrics.',
  },
  {
    icon: '\u{1F310}',
    title: 'Multi-IDE',
    description: 'VS Code, Cursor, Claude Code, Windsurf — use your preferred development environment.',
  },
  {
    icon: '\u{1F512}',
    title: 'Secure',
    description: 'All context stays local on your machine. Never sent to third-party servers.',
  },
  {
    icon: '\u{1F4CA}',
    title: 'Structured Output',
    description: 'AI-ready JSON context for precise debugging. No more parsing raw log dumps.',
  },
];

const FeaturesGrid: React.FC = () => (
  <section className="px-6 py-24" id="features">
    <div className="mx-auto max-w-6xl">
      <h2 className="mb-4 text-center text-3xl font-bold text-white sm:text-4xl">
        Everything You Need to Debug Faster
      </h2>
      <p className="mx-auto mb-16 max-w-xl text-center text-slate-400">
        A complete debugging toolkit, delivered through the Model Context Protocol.
      </p>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon, title, description }) => (
          <div
            key={title}
            className="group rounded-2xl border border-[#1e293b] bg-[#111118] p-8 transition-all duration-300 hover:border-[#3b82f6]/30 hover:shadow-lg hover:shadow-blue-500/5"
          >
            <span className="mb-4 block text-3xl">{icon}</span>
            <h3 className="mb-2 text-lg font-semibold text-white">{title}</h3>
            <p className="text-sm leading-relaxed text-slate-400">{description}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);

/* ─── Comparison Table ─────────────────────────────────────── */

const COMPARISON_ROWS = [
  { feature: 'MCP Native', rtm: true, sentry: false, logrocket: false, datadog: false },
  { feature: 'IDE Integration', rtm: true, sentry: false, logrocket: false, datadog: false },
  { feature: 'Free Tier', rtm: true, sentry: true, logrocket: false, datadog: false },
  { feature: 'Real-time Triage', rtm: true, sentry: false, logrocket: true, datadog: true },
];

const COMPARISON_PRICES: Record<string, string> = {
  RapidTriageME: 'from $19/mo',
  Sentry: '$29/mo',
  LogRocket: '$129/mo',
  DataDog: '$15+/mo',
};

const CheckIcon: React.FC = () => (
  <svg className="mx-auto h-5 w-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
);

const XIcon: React.FC = () => (
  <svg className="mx-auto h-5 w-5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
  </svg>
);

const ComparisonTable: React.FC = () => (
  <section className="px-6 py-24">
    <div className="mx-auto max-w-5xl">
      <h2 className="mb-4 text-center text-3xl font-bold text-white sm:text-4xl">
        How We Compare
      </h2>
      <p className="mx-auto mb-16 max-w-xl text-center text-slate-400">
        The only debugging platform built natively for the MCP + AI workflow.
      </p>

      <div className="overflow-x-auto rounded-2xl border border-[#1e293b]">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#1e293b] bg-[#111118]">
              <th className="px-6 py-4 font-medium text-slate-400">Feature</th>
              <th className="px-6 py-4 text-center font-semibold text-[#3b82f6]">RapidTriageME</th>
              <th className="px-6 py-4 text-center font-medium text-slate-400">Sentry</th>
              <th className="px-6 py-4 text-center font-medium text-slate-400">LogRocket</th>
              <th className="px-6 py-4 text-center font-medium text-slate-400">DataDog</th>
            </tr>
          </thead>
          <tbody>
            {COMPARISON_ROWS.map(({ feature, rtm, sentry, logrocket, datadog }) => (
              <tr key={feature} className="border-b border-[#1e293b]/50">
                <td className="px-6 py-4 text-slate-300">{feature}</td>
                <td className="px-6 py-4 text-center">{rtm ? <CheckIcon /> : <XIcon />}</td>
                <td className="px-6 py-4 text-center">{sentry ? <CheckIcon /> : <XIcon />}</td>
                <td className="px-6 py-4 text-center">{logrocket ? <CheckIcon /> : <XIcon />}</td>
                <td className="px-6 py-4 text-center">{datadog ? <CheckIcon /> : <XIcon />}</td>
              </tr>
            ))}
            <tr>
              <td className="px-6 py-4 font-medium text-slate-300">Price</td>
              {['RapidTriageME', 'Sentry', 'LogRocket', 'DataDog'].map((name) => (
                <td
                  key={name}
                  className={`px-6 py-4 text-center text-sm ${
                    name === 'RapidTriageME' ? 'font-semibold text-[#3b82f6]' : 'text-slate-400'
                  }`}
                >
                  {COMPARISON_PRICES[name]}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
);

/* ─── Pricing ──────────────────────────────────────────────── */

const PRICING_PLANS = [
  {
    name: 'Free',
    price: '$0',
    period: '/forever',
    description: '10 triages/month, 1 IDE',
    features: ['10 triages per month', '1 IDE connection', 'Console + Network tools', 'Community support'],
    cta: 'Get Started Free',
    highlight: false,
  },
  {
    name: 'Pro',
    price: '$19',
    period: '/mo',
    description: 'Unlimited triages, all IDEs',
    features: ['Unlimited triages', 'All IDE connections', 'All 14 MCP tools', 'Priority support', 'Export reports'],
    cta: 'Start Pro Trial',
    highlight: true,
  },
  {
    name: 'Team',
    price: '$49',
    period: '/mo',
    description: '5 seats, team dashboard',
    features: ['5 seats included', 'Everything in Pro', 'Team dashboard', 'GitHub integration', 'Shared triage history'],
    cta: 'Start Team Trial',
    highlight: false,
  },
];

const PricingSection: React.FC = () => (
  <section className="px-6 py-24" id="pricing">
    <div className="mx-auto max-w-5xl">
      <h2 className="mb-4 text-center text-3xl font-bold text-white sm:text-4xl">
        Simple, Transparent Pricing
      </h2>
      <p className="mx-auto mb-16 max-w-xl text-center text-slate-400">
        Start free. Upgrade as your team grows.
      </p>

      <div className="grid gap-8 md:grid-cols-3">
        {PRICING_PLANS.map((plan) => (
          <div
            key={plan.name}
            className={`relative flex flex-col rounded-2xl border p-8 transition-all duration-300 hover:-translate-y-1 ${
              plan.highlight
                ? 'border-transparent bg-gradient-to-b from-[#1a1a3e] to-[#0f0f2a] shadow-[0_0_40px_rgba(59,130,246,0.15)] hover:shadow-[0_0_60px_rgba(59,130,246,0.25)]'
                : 'border-[#1e293b] bg-[#111118] hover:border-[#334155]'
            }`}
          >
            {plan.highlight && (
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                <span className="rounded-full bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6] px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-white">
                  Most Popular
                </span>
              </div>
            )}

            <h3 className="text-xl font-bold text-white">{plan.name}</h3>
            <p className="mt-1 text-sm text-slate-400">{plan.description}</p>

            <div className="mt-6 flex items-baseline">
              <span className="text-4xl font-extrabold text-white">{plan.price}</span>
              <span className="ml-1 text-slate-400">{plan.period}</span>
            </div>

            <ul className="mb-8 mt-8 flex-1 space-y-3">
              {plan.features.map((feat) => (
                <li key={feat} className="flex items-center gap-3">
                  <svg className="h-5 w-5 flex-shrink-0 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-sm text-slate-300">{feat}</span>
                </li>
              ))}
            </ul>

            <a
              href="/pricing"
              className={`block w-full rounded-lg px-6 py-3 text-center text-sm font-semibold transition-all duration-200 ${
                plan.highlight
                  ? 'bg-gradient-to-r from-[#3b82f6] to-[#8b5cf6] text-white hover:from-[#2563eb] hover:to-[#7c3aed] shadow-lg shadow-blue-500/25'
                  : plan.name === 'Free'
                    ? 'border border-[#334155] bg-transparent text-slate-300 hover:border-[#3b82f6]/50 hover:text-white'
                    : 'bg-[#3b82f6]/10 text-[#3b82f6] hover:bg-[#3b82f6]/20'
              }`}
            >
              {plan.cta}
            </a>
          </div>
        ))}
      </div>

      <p className="mt-8 text-center text-sm text-slate-500">
        All paid plans include a 14-day free trial.{' '}
        <a href="/pricing" className="text-[#3b82f6] underline decoration-[#3b82f6]/30 hover:text-[#60a5fa]">
          View full pricing details &rarr;
        </a>
      </p>
    </div>
  </section>
);

/* ─── Quick Install CTA ───────────────────────────────────── */

const InstallCTA: React.FC = () => (
  <section className="px-6 py-24">
    <div className="mx-auto max-w-3xl rounded-2xl border border-[#1e293b] bg-[#111118] p-8 md:p-12">
      <h2 className="mb-2 text-center text-2xl font-bold text-white sm:text-3xl">
        Get Started in 60 Seconds
      </h2>
      <p className="mb-8 text-center text-slate-400">
        Install the MCP server and connect it to your IDE.
      </p>

      <CodeBlock
        language="bash"
        code={`# Install RapidTriageME MCP Server
npm install @rapidtriageme/mcp

# Add to ~/claude_desktop_config.json:
{
  "mcpServers": {
    "rapidtriage": {
      "command": "npx",
      "args": ["@rapidtriageme/mcp"]
    }
  }
}`}
      />

      <div className="mt-8 text-center">
        <a
          href="/api-docs"
          className="group inline-flex items-center gap-2 rounded-xl bg-[#3b82f6] px-7 py-3.5 text-sm font-semibold text-white transition-all hover:bg-[#2563eb] hover:shadow-xl hover:shadow-blue-500/25"
        >
          Read Full Docs
          <span className="inline-block transition-transform group-hover:translate-x-1">&rarr;</span>
        </a>
      </div>
    </div>
  </section>
);

/* ─── Footer ───────────────────────────────────────────────── */

const FOOTER_LINKS = [
  { label: 'GitHub', href: 'https://github.com/siri1410/smartrapidtriage' },
  { label: 'npm', href: 'https://www.npmjs.com/package/@rapidtriageme/mcp' },
  { label: 'Docs', href: '/api-docs' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
];

const Footer: React.FC = () => (
  <footer className="border-t border-[#1e293b] px-6 py-12">
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-between">
        <a href="#" className="flex items-center gap-2 text-lg font-bold text-white">
          <span className="text-xl">&#x1F50D;</span> RapidTriageME
        </a>
        <div className="flex flex-wrap justify-center gap-6">
          {FOOTER_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-sm text-slate-500 transition-colors hover:text-slate-300"
            >
              {link.label}
            </a>
          ))}
        </div>
      </div>
      <div className="mt-8 text-center text-sm text-slate-600">
        Built with &#x1F531; by Yarlis | &copy; 2026 RapidTriageME
      </div>
    </div>
  </footer>
);

/* ─── Main Landing Page ────────────────────────────────────── */

export const LandingPage: React.FC = () => {
  useEffect(() => {
    // Smooth scroll for anchor links
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLAnchorElement;
      if (target.tagName === 'A' && target.hash && target.hash.startsWith('#')) {
        const el = document.querySelector(target.hash);
        if (el) {
          e.preventDefault();
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }
    };
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white antialiased">
      <style>{`
        @keyframes gradient {
          0% { background-position: 0% center; }
          100% { background-position: 200% center; }
        }
      `}</style>
      <Nav />
      <Hero />
      <ProblemSolution />
      <HowItWorks />
      <FeaturesGrid />
      <ComparisonTable />
      <PricingSection />
      <InstallCTA />
      <Footer />
    </div>
  );
};

export default LandingPage;
