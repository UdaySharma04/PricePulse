import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  CheckCircle2,
  Layers,
  Moon,
  Percent,
  Sun,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { DashboardData, Recommendation } from '../types';

interface Props {
  dashboard: DashboardData | null;
  recommendations: Recommendation[];
  darkMode: boolean;
  onToggleDark: () => void;
  onLaunchApp: (tab?: 'dashboard' | 'recommendations' | 'competitors' | 'products' | 'simulator') => void;
}

const SHOWCASE_ITEMS = [
  {
    sku: 'GL009',
    name: 'Organic Almonds',
    meta: '500 g | Dry Fruits',
    emoji: '🌰',
    yourPrice: 450,
    median: 420,
    suggested: 425,
    margin: '33.3%',
    marginNote: 'healthy',
    compCount: 3,
    bars: [
      { label: 'You', value: 450, isYou: true },
      { label: 'Comp. A', value: 415, isYou: false },
      { label: 'Comp. B', value: 395, isYou: false },
      { label: 'Comp. C', value: 440, isYou: false },
    ],
    recText: 'Reduce price to ₹425 to improve competitiveness',
  },
  {
    sku: 'GL002',
    name: 'Organic Jaggery Powder',
    meta: '500 g | Sweeteners',
    emoji: '🍯',
    yourPrice: 99,
    median: 132,
    suggested: 120,
    margin: '37.4%',
    marginNote: 'underpriced',
    compCount: 3,
    bars: [
      { label: 'You', value: 99, isYou: true },
      { label: 'Comp. A', value: 135, isYou: false },
      { label: 'Comp. B', value: 125, isYou: false },
      { label: 'Comp. C', value: 132, isYou: false },
    ],
    recText: 'Raise price to ₹120 to capture lost margin',
  },
  {
    sku: 'GL005',
    name: 'Raw Forest Honey',
    meta: '250 g | Sweeteners',
    emoji: '🐝',
    yourPrice: 349,
    median: 268,
    suggested: 273,
    margin: '59.9%',
    marginNote: 'overpriced',
    compCount: 3,
    bars: [
      { label: 'You', value: 349, isYou: true },
      { label: 'Comp. A', value: 275, isYou: false },
      { label: 'Comp. B', value: 250, isYou: false },
      { label: 'Comp. C', value: 260, isYou: false },
    ],
    recText: 'Reduce price to ₹273 to recover falling sales',
  },
];

function useAnimatedNumber(target: number, durationMs = 450) {
  const [val, setVal] = useState(target);
  useEffect(() => {
    const startVal = val;
    const diff = target - startVal;
    if (diff === 0) return;
    const startTime = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(startVal + diff * eased));
      if (t < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target]);
  return val;
}

export const LandingPage: React.FC<Props> = ({
  dashboard,
  recommendations,
  darkMode,
  onToggleDark,
  onLaunchApp,
}) => {
  const [idx, setIdx] = useState(0);
  const [introLeaving, setIntroLeaving] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [loadPct, setLoadPct] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const pctTimer = setInterval(() => {
      setLoadPct((prev) => {
        if (prev >= 100) {
          clearInterval(pctTimer);
          return 100;
        }
        return Math.min(100, prev + 4);
      });
    }, 65);

    const t1 = setTimeout(() => setIntroLeaving(true), 2150);
    const t2 = setTimeout(() => setIntroDone(true), 2800);
    return () => {
      clearInterval(pctTimer);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      setIdx((p) => (p + 1) % SHOWCASE_ITEMS.length);
    }, 4000);
    return () => clearInterval(t);
  }, []);

  const item = SHOWCASE_ITEMS[idx];
  const liveRec = recommendations.find((r) => r.sku === item.sku);
  const targetYour = Math.round(liveRec?.current_price_inr ?? item.yourPrice);
  const targetMedian = Math.round(liveRec?.market_median_inr ?? item.median);
  const targetSuggested = Math.round(liveRec?.recommended_price_inr ?? item.suggested);

  const animYour = useAnimatedNumber(targetYour);
  const animMedian = useAnimatedNumber(targetMedian);
  const animSuggested = useAnimatedNumber(targetSuggested);

  const maxBar = Math.max(...item.bars.map((b) => b.value), targetYour) * 1.08;

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: Number((-ny * 8).toFixed(2)), y: Number((nx * 10).toFixed(2)) });
  };

  const tickerItems = [
    `${dashboard?.kpis.total_products ?? 40} GreenLeaf SKUs Analyzed`,
    `+₹${Math.round(dashboard?.kpis.projected_monthly_profit_gain_inr ?? 27503).toLocaleString('en-IN')}/mo Simulated Profit Lift`,
    `${dashboard?.success_metrics.guardrail_compliance_pct ?? 100}% Margin Guardrail Compliance`,
    `Unit-Normalized Pack Matching (1kg ↔ 500g)`,
    `Avg Gross Margin ${dashboard?.kpis.avg_gross_margin_pct ?? 42.6}%`,
    `Zero Unauthorized Scraping · Source & Date Tracked`,
  ];

  return (
    <div
      className={`min-h-screen flex flex-col justify-between overflow-x-hidden transition-colors duration-200 ${
        darkMode ? 'bg-[#0B0F0D] text-zinc-100' : 'bg-white text-[#18181B]'
      }`}
    >
      {/* Intro Splash Curtain Reveal Animation */}
      {!introDone && (
        <div
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden transition-all duration-700 ease-out ${
            darkMode
              ? 'bg-gradient-to-b from-[#0E1712] via-[#0B0F0D] to-[#0B0F0D]'
              : 'bg-gradient-to-b from-[#EAF7EE] via-[#F7FAF8] to-white'
          } ${
            introLeaving ? '-translate-y-full scale-95 opacity-0 pointer-events-none' : 'translate-y-0 scale-100 opacity-100'
          }`}
        >
          <span className="animate-drift-1 pointer-events-none absolute left-[22%] top-[55%] rounded-full bg-emerald-200/60 px-2.5 py-1 text-xs font-bold text-[#1B8A3E]">
            ₹425
          </span>
          <span className="animate-drift-2 pointer-events-none absolute right-[24%] top-[60%] rounded-full bg-emerald-100/80 px-2.5 py-1 text-xs font-bold text-[#1B8A3E]">
            +14.2%
          </span>
          <span className="animate-drift-3 pointer-events-none absolute left-[45%] top-[72%] rounded-full bg-zinc-200/70 px-2 py-0.5 text-[11px] font-semibold text-zinc-600">
            Margin Safe
          </span>

          <div className="relative flex flex-col items-center gap-5">
            <div className="animate-chip-1 hidden sm:flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1 text-[11px] font-semibold text-[#1B8A3E] shadow-md absolute -top-10 -left-28">
              <span className="h-1.5 w-1.5 rounded-full bg-[#1B8A3E] animate-ping" />
              +14% Margin Lift
            </div>
            <div className="animate-chip-2 hidden sm:flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-[11px] font-semibold text-zinc-800 shadow-md absolute -top-6 -right-32">
              ₹425 Optimal Price
            </div>
            <div className="animate-chip-3 hidden sm:flex items-center gap-1.5 rounded-full border border-emerald-200 bg-[#EAF7EE] px-3 py-1 text-[11px] font-semibold text-[#1B8A3E] shadow-md absolute -bottom-2 -right-36">
              100% Guardrail Safe
            </div>

            <div className="relative flex items-center justify-center">
              <span className="animate-ripple-1 absolute h-20 w-20 rounded-2xl border-2 border-[#1B8A3E]/35" />
              <span className="animate-ripple-2 absolute h-20 w-20 rounded-2xl border-2 border-[#1B8A3E]/20" />
              <div className="animate-spring-pop relative flex h-20 w-20 items-end justify-center gap-1.5 rounded-2xl bg-[#1B8A3E] p-4 shadow-[0_20px_44px_-8px_rgba(27,138,62,0.55)]">
                <div className="w-2.5 h-5 rounded-sm bg-white/80 animate-bar-1" />
                <div className="w-2.5 h-8 rounded-sm bg-white/95 animate-bar-2" />
                <div className="w-2.5 h-11 rounded-sm bg-white animate-bar-3" />
              </div>
            </div>

            <div className="text-center animate-fade-up">
              <div className={`font-heading text-3xl font-bold tracking-tight ${darkMode ? 'text-white' : 'text-zinc-900'}`}>
                Price <span className={darkMode ? 'text-emerald-400' : 'text-[#1B8A3E]'}>Pulse</span>
              </div>
              <div className={`mt-1 text-xs font-medium tabular-nums ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>
                {loadPct < 45
                  ? `Loading 40 SKUs... ${loadPct}%`
                  : loadPct < 85
                  ? `Normalizing market prices... ${loadPct}%`
                  : `Pricing engine ready · ${loadPct}%`}
              </div>
            </div>

            <div className="mt-1 h-1.5 w-52 overflow-hidden rounded-full bg-zinc-200/80">
              <div className="h-full w-0 rounded-full bg-gradient-to-r from-[#1B8A3E] to-emerald-400 animate-intro-sweep" />
            </div>
          </div>
        </div>
      )}

      {/* Top Navbar */}
      <header
        className={`w-full border-b backdrop-blur-sm sticky top-0 z-30 transition-colors ${
          darkMode ? 'border-white/10 bg-[#0B0F0D]/90' : 'border-zinc-100 bg-white/90'
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#1B8A3E] text-white">
              <BarChart2 className="h-4 w-4" />
            </div>
            <span className={`font-heading text-lg font-bold tracking-tight ${darkMode ? 'text-white' : 'text-zinc-900'}`}>
              Price Pulse
            </span>
          </div>
          <div className={`flex items-center gap-4 text-xs font-medium ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>
            <span className="hidden sm:flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#1B8A3E]"></span>
              </span>
              Pricing Intelligence Platform
            </span>
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onToggleDark();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onToggleDark();
                }
              }}
              title={darkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              className={`cursor-pointer inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                darkMode
                  ? 'border-white/15 bg-white/5 text-zinc-200 hover:bg-white/10'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              {darkMode ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-zinc-600" />}
              {darkMode ? 'Light' : 'Dark'}
            </span>
          </div>
        </div>
      </header>

      {/* Hero Section with Mouse-Tracking 3D Parallax & Drifting Particles */}
      <section
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={() => setTilt({ x: 0, y: 0 })}
        className={`relative overflow-hidden bg-gradient-to-b pt-12 pb-16 ${
          darkMode ? 'from-[#0F1913] via-[#0D1310] to-[#0B0F0D]' : 'from-[#F4FAF5] via-[#F7FBF8] to-white'
        }`}
      >
        {/* Drifting ambient particles */}
        <span className="animate-drift-1 pointer-events-none absolute left-[8%] top-[70%] rounded-full bg-emerald-100/80 px-2 py-0.5 text-[11px] font-bold text-[#1B8A3E]">
          +14%
        </span>
        <span className="animate-drift-2 pointer-events-none absolute left-[38%] top-[78%] rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-[#1B8A3E]">
          ₹
        </span>
        <span className="animate-drift-3 pointer-events-none absolute right-[10%] top-[75%] rounded-full bg-emerald-100/70 px-2 py-0.5 text-[11px] font-bold text-[#1B8A3E]">
          ↑ Optimal
        </span>

        {/* Soft Organic Wave SVG Backdrop */}
        <svg
          className={`pointer-events-none absolute inset-x-0 bottom-0 w-full ${darkMode ? 'text-[#0B0F0D]' : 'text-white'}`}
          viewBox="0 0 1440 160"
          fill="currentColor"
          preserveAspectRatio="none"
        >
          <path d="M0,96 C320,160 620,20 960,96 C1200,150 1350,120 1440,80 L1440,160 L0,160 Z" />
        </svg>

        <div className="relative mx-auto max-w-6xl px-6">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            {/* Left Copy + Single CTA Button */}
            <div className="lg:col-span-5 space-y-5">
              <h1 className={`animate-hero-1 font-heading text-4xl sm:text-[46px] font-bold tracking-tight leading-[1.12] ${darkMode ? 'text-white' : 'text-zinc-900'}`}>
                Stop Guessing.
                <br />
                Start{' '}
                <span className={`relative inline-block ${darkMode ? 'text-emerald-400' : 'text-[#1B8A3E]'}`}>
                  Pricing Smarter.
                  <svg
                    className={`animate-spin-slow absolute -top-3 -right-6 h-5 w-5 ${darkMode ? 'text-emerald-400' : 'text-[#1B8A3E]'}`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  >
                    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4" />
                  </svg>
                </span>
              </h1>

              <p className={`animate-hero-2 text-sm sm:text-base leading-relaxed max-w-md ${darkMode ? 'text-zinc-400' : 'text-zinc-600'}`}>
                Know where your prices stand. Understand your competitors. Make smarter pricing
                decisions. All in one place.
              </p>

              {/* THE SINGLE BUTTON */}
              <div className="animate-hero-3 pt-2">
                <button
                  onClick={() => onLaunchApp('dashboard')}
                  className="animate-cta-glow group relative overflow-hidden inline-flex items-center gap-2.5 rounded-xl bg-[#1B8A3E] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#157332] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200"
                >
                  <span className="animate-shimmer pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
                  <span className="relative">Explore Price Pulse</span>
                  <ArrowRight className="relative h-4 w-4 group-hover:translate-x-1 transition-transform duration-200" />
                </button>
              </div>
            </div>

            {/* Right Interactive 3D Parallax Showcase */}
            <div className="lg:col-span-7 relative py-4 lg:py-6">
              <div
                className="relative mx-auto max-w-md lg:max-w-lg transition-transform duration-200 ease-out"
                style={{
                  transform: `perspective(1000px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
                }}
              >
                {/* Main Product Card */}
                <div
                  className={`animate-card-bob relative z-10 rounded-2xl border p-6 shadow-[0_24px_56px_-15px_rgba(27,138,62,0.16)] ${
                    darkMode ? 'border-white/10 bg-[#121815]' : 'border-zinc-200/80 bg-white'
                  }`}
                >
                  <div key={item.sku} className="animate-fade-up">
                    {/* Product Header */}
                    <div className={`flex items-center gap-3 pb-4 border-b ${darkMode ? 'border-white/10' : 'border-zinc-100'}`}>
                      <div className={`flex h-11 w-11 items-center justify-center rounded-xl border text-2xl ${darkMode ? 'bg-amber-500/15 border-amber-500/20' : 'bg-amber-50 border-amber-100'}`}>
                        {item.emoji}
                      </div>
                      <div className="flex-1">
                        <div className={`text-base font-bold ${darkMode ? 'text-white' : 'text-zinc-900'}`}>{item.name}</div>
                        <div className={`text-xs ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>{item.meta}</div>
                      </div>
                      <div className="flex gap-1">
                        {SHOWCASE_ITEMS.map((_, i) => (
                          <span
                            key={i}
                            className={`h-1.5 rounded-full transition-all duration-300 ${
                              i === idx ? 'w-4 bg-[#1B8A3E]' : darkMode ? 'w-1.5 bg-white/15' : 'w-1.5 bg-zinc-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* 3 Animated Price Boxes */}
                    <div className="grid grid-cols-3 gap-3 py-4 text-center tabular-nums">
                      <div>
                        <div className={`text-[11px] ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>Your Price</div>
                        <div className={`mt-0.5 text-lg font-bold ${darkMode ? 'text-white' : 'text-zinc-900'}`}>₹{animYour}</div>
                      </div>
                      <div>
                        <div className={`text-[11px] ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>Market Median</div>
                        <div className={`mt-0.5 text-lg font-bold ${darkMode ? 'text-white' : 'text-zinc-900'}`}>₹{animMedian}</div>
                      </div>
                      <div className={`rounded-xl py-1.5 px-2 ${darkMode ? 'bg-emerald-500/15' : 'bg-[#E8F6EC]'}`}>
                        <div className={`text-[11px] font-medium ${darkMode ? 'text-emerald-400' : 'text-[#1B8A3E]'}`}>Suggested Price</div>
                        <div className={`mt-0.5 text-lg font-bold ${darkMode ? 'text-emerald-400' : 'text-[#1B8A3E]'}`}>₹{animSuggested}</div>
                      </div>
                    </div>

                    {/* Pulsing Status Pill */}
                    <div className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold ${darkMode ? 'bg-emerald-500/15 text-emerald-400' : 'bg-[#EAF7EE] text-[#1B8A3E]'}`}>
                      <span className="h-2 w-2 rounded-full bg-[#1B8A3E] animate-ping" />
                      <TrendingUp className="h-3.5 w-3.5" />
                      Price Optimization Available
                    </div>

                    {/* Mini Animated Bar Chart */}
                    <div className="mt-5 flex items-end justify-between gap-4 pt-2">
                      <div className="relative flex-1 flex items-end justify-around gap-2 h-28 border-b border-zinc-200 pb-1">
                        <div
                          className="pointer-events-none absolute inset-x-0 border-t border-dashed border-zinc-300 transition-all duration-500"
                          style={{ bottom: `${Math.min(92, (targetMedian / maxBar) * 100)}%` }}
                        />
                        {item.bars.map((b, bIdx) => {
                          const hPct = Math.max(18, Math.round((b.value / maxBar) * 100));
                          return (
                            <div key={b.label} className="flex flex-col items-center gap-1 w-10 h-full justify-end">
                              <div
                                className={`w-full rounded-t-md origin-bottom transition-all duration-500 ${
                                  b.isYou ? 'bg-[#1B8A3E] animate-bar-1' : 'bg-zinc-200 animate-bar-2'
                                }`}
                                style={{ height: `${hPct}%`, animationDelay: `${bIdx * 90}ms` }}
                              />
                              <span className="text-[10px] text-zinc-500 whitespace-nowrap">{b.label}</span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="space-y-1.5 text-[10px] text-zinc-600 shrink-0 pb-4 tabular-nums">
                        <div className="flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-sm bg-[#1B8A3E]" />
                          <span>Your Price (₹{animYour})</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-2.5 border-t border-dashed border-zinc-400" />
                          <span>Market Median (₹{animMedian})</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Floating Satellite 1 with Parallax */}
                <div
                  className={`hidden sm:flex animate-sat-a absolute -left-10 -top-4 z-20 w-44 items-start gap-2.5 rounded-xl border p-3 shadow-lg transition-transform duration-200 ${
                    darkMode ? 'border-white/10 bg-[#121815]' : 'border-zinc-200/90 bg-white'
                  }`}
                  style={{ transform: `translate(${tilt.y * 1.4}px, ${tilt.x * -1.4}px)` }}
                >
                  <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${darkMode ? 'bg-emerald-500/15 text-emerald-400' : 'bg-[#EAF7EE] text-[#1B8A3E]'}`}>
                    <BarChart2 className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <div className={`text-[11px] font-bold ${darkMode ? 'text-white' : 'text-zinc-900'}`}>Market Insights</div>
                    <div className={`text-[10px] leading-snug mt-0.5 tabular-nums ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>
                      ₹{animMedian} median price across {item.compCount} competitors
                    </div>
                  </div>
                </div>

                {/* Floating Satellite 2 with Parallax */}
                <div
                  className={`hidden sm:flex animate-sat-b absolute -left-8 bottom-10 z-20 w-40 items-start gap-2.5 rounded-xl border p-3 shadow-lg transition-transform duration-200 ${
                    darkMode ? 'border-white/10 bg-[#121815]' : 'border-zinc-200/90 bg-white'
                  }`}
                  style={{ transform: `translate(${tilt.y * 1.8}px, ${tilt.x * -1.8}px)` }}
                >
                  <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${darkMode ? 'bg-emerald-500/15 text-emerald-400' : 'bg-[#EAF7EE] text-[#1B8A3E]'}`}>
                    <Percent className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <div className={`text-[11px] font-bold ${darkMode ? 'text-white' : 'text-zinc-900'}`}>Margin Analysis</div>
                    <div className={`text-[10px] leading-snug mt-0.5 tabular-nums ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>
                      {item.margin} gross margin ({item.marginNote})
                    </div>
                  </div>
                </div>

                {/* Floating Satellite 3 with Parallax */}
                <div
                  className={`hidden sm:flex animate-sat-a absolute -right-10 top-16 z-20 w-44 flex-col gap-1.5 rounded-xl border p-3 shadow-lg transition-transform duration-200 ${
                    darkMode ? 'border-white/10 bg-[#121815]' : 'border-zinc-200/90 bg-white'
                  }`}
                  style={{ transform: `translate(${tilt.y * 2}px, ${tilt.x * -2}px)` }}
                >
                  <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${darkMode ? 'bg-emerald-500/15 text-emerald-400' : 'bg-[#EAF7EE] text-[#1B8A3E]'}`}>
                    <Target className="h-3.5 w-3.5" />
                  </div>
                  <div className={`text-[11px] font-bold ${darkMode ? 'text-white' : 'text-zinc-900'}`}>Pricing Recommendation</div>
                  <div className={`text-[10px] leading-snug ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>{item.recText}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Continuous Live Telemetry Marquee */}
      <div className={`border-y py-2.5 overflow-hidden ${darkMode ? 'border-white/10 bg-[#101512]' : 'border-zinc-100 bg-[#FAFDFB]'}`}>
        <div className={`animate-marquee flex items-center gap-10 text-xs font-medium ${darkMode ? 'text-zinc-400' : 'text-zinc-600'}`}>
          {[...tickerItems, ...tickerItems].map((tItem, i) => (
            <span key={i} className="flex items-center gap-2 whitespace-nowrap">
              <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${darkMode ? 'text-emerald-400' : 'text-[#1B8A3E]'}`} />
              {tItem}
            </span>
          ))}
        </div>
      </div>

      {/* Middle 3-Step Section */}
      <section className="mx-auto w-full max-w-6xl px-6 py-12">
        <div className="text-center max-w-xl mx-auto mb-10">
          <h2 className={`font-heading text-2xl sm:text-3xl font-bold leading-snug ${darkMode ? 'text-white' : 'text-zinc-900'}`}>
            Every price tells a story.
            <br />
            Make yours <span className={darkMode ? 'text-emerald-400' : 'text-[#1B8A3E]'}>profitable.</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              icon: <BarChart2 className="h-5 w-5" />,
              title: '01 – Market Intelligence',
              desc: 'Understand competitor pricing and identify where your products stand in the market.',
            },
            {
              icon: <Layers className="h-5 w-5" />,
              title: '02 – Smarter Decisions',
              desc: 'Discover which products are overpriced, underpriced or correctly positioned.',
            },
            {
              icon: <TrendingUp className="h-5 w-5" />,
              title: '03 – Profit Optimization',
              desc: 'Make informed pricing decisions while protecting your profit margins.',
            },
          ].map((card) => (
            <div
              key={card.title}
              className={`group saas-card-interactive flex items-start gap-4 rounded-2xl border p-6 shadow-sm ${
                darkMode ? 'border-white/10 bg-[#121815]' : 'border-zinc-200/80 bg-white'
              }`}
            >
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl group-hover:scale-110 group-hover:rotate-3 transition-transform duration-200 ${darkMode ? 'bg-emerald-500/15 text-emerald-400' : 'bg-[#EAF7EE] text-[#1B8A3E]'}`}>
                {card.icon}
              </div>
              <div>
                <h3 className={`text-sm font-bold ${darkMode ? 'text-white' : 'text-zinc-900'}`}>{card.title}</h3>
                <p className={`mt-1.5 text-xs leading-relaxed ${darkMode ? 'text-zinc-400' : 'text-zinc-600'}`}>
                  {card.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Storefront Feature Banner with Animated Bars */}
      <section className="mx-auto w-full max-w-5xl px-6 pb-12">
        <div
          className={`rounded-2xl border p-8 flex flex-col gap-6 md:flex-row md:items-center ${
            darkMode ? 'border-white/10 bg-[#121815]' : 'border-zinc-200/80 bg-[#F7F8F9]'
          }`}
        >
          <div className={`flex items-center justify-center md:w-1/3 md:border-r md:pr-6 ${darkMode ? 'md:border-white/10' : 'md:border-zinc-200'}`}>
            <svg className="h-24 w-28 animate-float-gentle" viewBox="0 0 120 100" fill="none">
              <rect x="20" y="42" width="76" height="44" rx="6" fill="#FFFFFF" stroke="#E4E4E7" strokeWidth="2" />
              <path d="M14 42 L24 22 H92 L102 42 Z" fill="#22C55E" />
              <path d="M26 42 C26 49 38 49 38 42 C38 49 50 49 50 42 C50 49 62 49 62 42 C62 49 74 49 74 42 C74 49 86 49 86 42" fill="#16A34A" />
              <rect x="34" y="54" width="22" height="22" rx="3" fill="#DCFCE7" />
              <rect x="64" y="54" width="18" height="32" rx="3" fill="#E4E4E7" />
              <rect x="78" y="64" width="28" height="22" rx="5" fill="#FFFFFF" stroke="#E4E4E7" strokeWidth="1.5" />
              <rect className="animate-bar-loop-1" x="83" y="76" width="4" height="6" rx="1" fill="#1B8A3E" />
              <rect className="animate-bar-loop-2" x="90" y="72" width="4" height="10" rx="1" fill="#1B8A3E" />
              <rect className="animate-bar-loop-3" x="97" y="68" width="4" height="14" rx="1" fill="#1B8A3E" />
            </svg>
          </div>

          <div className="md:w-2/3 space-y-2">
            <h3 className={`font-heading text-xl sm:text-2xl font-bold leading-snug ${darkMode ? 'text-white' : 'text-zinc-900'}`}>
              Big retailers have pricing teams.
              <br />
              Now, so can you.
            </h3>
            <p className={`text-xs sm:text-sm leading-relaxed ${darkMode ? 'text-zinc-400' : 'text-zinc-600'}`}>
              Bring competitive pricing intelligence within reach of every small business.
              <br />
              No expensive analysts. No complicated spreadsheets. Just clearer pricing decisions.
            </p>
          </div>
        </div>

        <div className="mt-10 text-center space-y-1.5">
          <h3 className={`font-heading text-xl sm:text-2xl font-bold ${darkMode ? 'text-white' : 'text-zinc-900'}`}>
            Your next pricing decision <span className={darkMode ? 'text-emerald-400' : 'text-[#1B8A3E]'}>starts here.</span>
          </h3>
          <p className={`text-xs ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>
            Stop relying on guesswork. Start understanding your market.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className={`border-t ${darkMode ? 'border-white/10 bg-[#0B0F0D]' : 'border-zinc-100 bg-white'}`}>
        <div className={`mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4 text-xs ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>
          <div className="flex items-center gap-2">
            <div className="flex h-5 w-5 items-center justify-center rounded bg-[#1B8A3E] text-white">
              <BarChart2 className="h-3 w-3" />
            </div>
            <span className={`font-semibold ${darkMode ? 'text-white' : 'text-zinc-900'}`}>Price Pulse</span>
            <span className={darkMode ? 'text-zinc-700' : 'text-zinc-300'}>|</span>
            <span>Smarter Pricing. Better Decisions.</span>
          </div>
          <span>© 2026 Price Pulse. All rights reserved.</span>
        </div>
      </footer>
    </div>
  );
};
