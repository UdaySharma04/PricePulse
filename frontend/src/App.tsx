import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart2,
  BarChart3,
  CheckCircle2,
  Globe,
  Home,
  Moon,
  Package,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { api } from './api';
import { CompetitorsView } from './components/CompetitorsView';
import { DashboardView } from './components/DashboardView';
import { LandingPage } from './components/LandingPage';
import { ProductsView } from './components/ProductsView';
import { RecommendationsView } from './components/RecommendationsView';
import { SimulatorView } from './components/SimulatorView';
import type {
  CompetitorComparison,
  DashboardData,
  Product,
  Recommendation,
} from './types';

export type Tab = 'dashboard' | 'products' | 'competitors' | 'recommendations' | 'simulator';
export type RecFilter = 'ALL' | 'INCREASE' | 'DECREASE' | 'MAINTAIN';

interface Toast {
  id: number;
  message: string;
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('pp_theme') === 'dark';
  });
  const [showLanding, setShowLanding] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [focusSku, setFocusSku] = useState<string | null>(null);
  const [recFilter, setRecFilter] = useState<RecFilter>('ALL');
  const [quickQuery, setQuickQuery] = useState('');
  const [quickOpen, setQuickOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [comparisons, setComparisons] = useState<CompetitorComparison[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);

  const notify = useCallback((message: string) => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      setError(null);
      const [dash, prodRes, compRes, recRes] = await Promise.all([
        api.getDashboard(),
        api.getProducts(),
        api.getCompetitors(),
        api.getRecommendations(),
      ]);
      setDashboard(dash);
      setProducts(prodRes.products);
      setComparisons(compRes.comparisons);
      setRecommendations(recRes.recommendations);
    } catch (err: any) {
      setError(err.message || 'Failed to connect to Price Pulse API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('pp_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const toggleTheme = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      localStorage.setItem('pp_theme', next ? 'dark' : 'light');
      return next;
    });
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleNavigate = (tab: Tab, sku?: string, filter?: RecFilter) => {
    setFocusSku(sku || null);
    if (filter) setRecFilter(filter);
    else if (tab === 'recommendations' && !sku) setRecFilter('ALL');
    setActiveTab(tab);
    setQuickOpen(false);
    setQuickQuery('');
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await api.resetDemo();
      await loadAll();
      notify('Reset GreenLeaf Organics 40-product demo dataset');
    } finally {
      setResetting(false);
    }
  };

  const pendingRecsCount = recommendations.filter(
    (r) => r.action !== 'MAINTAIN' && r.decision_status === 'pending'
  ).length;

  const navItems: { id: Tab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'dashboard', label: 'Overview', icon: <BarChart3 className="h-4 w-4" /> },
    {
      id: 'recommendations',
      label: 'Recommendations',
      icon: <Sparkles className="h-4 w-4" />,
      badge: pendingRecsCount,
    },
    { id: 'competitors', label: 'Competitors', icon: <Globe className="h-4 w-4" /> },
    { id: 'products', label: 'Catalogue', icon: <Package className="h-4 w-4" />, badge: products.length },
    { id: 'simulator', label: 'What-If Simulator', icon: <Sliders className="h-4 w-4" /> },
  ];

  const pageTitle: Record<Tab, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Pricing Overview',
      subtitle: 'GreenLeaf Organics · Live margins, market positioning & profit opportunities',
    },
    recommendations: {
      title: 'Pricing Recommendations',
      subtitle: 'Explainable price decisions backed by market median, demand & margin guardrails',
    },
    competitors: {
      title: 'Competitor Intelligence',
      subtitle: 'Fuzzy-matched market listings normalized to your exact pack sizes',
    },
    products: {
      title: 'Product Catalogue',
      subtitle: 'Manage SKUs, cost prices, stock levels & minimum acceptable gross margins',
    },
    simulator: {
      title: 'What-If Price Simulator',
      subtitle: 'Test price changes interactively and preview margin & profit impact',
    },
  };

  const quickMatches = quickQuery.trim()
    ? products
        .filter(
          (p) =>
            p.product_name.toLowerCase().includes(quickQuery.toLowerCase()) ||
            p.sku.toLowerCase().includes(quickQuery.toLowerCase())
        )
        .slice(0, 6)
    : [];

  if (showLanding) {
    return (
      <div className={darkMode ? 'dark' : ''}>
        <LandingPage
          dashboard={dashboard}
          recommendations={recommendations}
          darkMode={darkMode}
          onToggleDark={toggleTheme}
          onLaunchApp={(tab) => {
            if (tab) setActiveTab(tab);
            setShowLanding(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className={`${darkMode ? 'dark ' : ''}min-h-screen bg-[#F7FAF8] dark:bg-[#0B0F0D] text-[#18181B] dark:text-zinc-100 flex flex-col lg:flex-row transition-colors duration-200`}>
      {/* Crisp Sidebar matching Landing Page */}
      <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-200/80 dark:border-white/10 bg-white dark:bg-[#111613] flex flex-col justify-between transition-colors duration-200">
        <div>
          <div className="flex items-center gap-2.5 px-5 py-5 border-b border-zinc-100 dark:border-white/10">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1B8A3E] text-white shadow-sm">
              <BarChart2 className="h-4 w-4" />
            </div>
            <div>
              <div className="font-heading text-base font-bold tracking-tight text-zinc-900 dark:text-white">
                Price Pulse
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">GreenLeaf Organics</div>
            </div>
          </div>

          <nav className="p-3 space-y-1 flex lg:flex-col overflow-x-auto">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id)}
                  className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium whitespace-nowrap transition-all ${
                    active
                      ? 'bg-[#EAF7EE] dark:bg-[#1B8A3E]/20 text-[#1B8A3E] dark:text-emerald-400 font-semibold'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-white/5 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span className={active ? 'text-[#1B8A3E] dark:text-emerald-400' : 'text-zinc-400 dark:text-zinc-500'}>{item.icon}</span>
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                        active ? 'bg-[#1B8A3E] text-white' : 'bg-zinc-100 dark:bg-white/10 text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-zinc-100 dark:border-white/10 space-y-2.5">
          <div className="rounded-xl bg-[#F4FAF5] dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-500/20 p-3 text-[11px] text-zinc-600 dark:text-zinc-400">
            <div className="flex items-center gap-2 font-semibold text-zinc-800 dark:text-zinc-200">
              <span className="h-2 w-2 rounded-full bg-[#1B8A3E]"></span>
              40 SKUs · 3M Sales Active
            </div>
            <p className="mt-1 text-zinc-500 dark:text-zinc-400">Synthetic market feed loaded</p>
          </div>
          <button
            onClick={toggleTheme}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/5 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/10 transition-colors"
          >
            {darkMode ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-zinc-500" />}
            {darkMode ? 'Light Theme' : 'Dark Theme'}
          </button>
          <button
            onClick={() => setShowLanding(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/5 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/10 transition-colors"
          >
            <Home className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
            Landing Page
          </button>
          <button
            onClick={handleResetDemo}
            disabled={resetting}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/5 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-white/10 transition-colors disabled:opacity-50"
          >
            <RotateCcw className={`h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400 ${resetting ? 'animate-spin' : ''}`} />
            {resetting ? 'Resetting...' : 'Reset Demo Data'}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 border-b border-zinc-200/80 dark:border-white/10 bg-white/90 dark:bg-[#111613]/90 backdrop-blur-md px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 transition-colors duration-200">
          <div>
            <h1 className="font-heading text-lg font-bold tracking-tight text-zinc-900 dark:text-white">
              {pageTitle[activeTab].title}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{pageTitle[activeTab].subtitle}</p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              title={darkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              className="hidden lg:inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-[#F7FAF8] dark:bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-zinc-600" />}
              {darkMode ? 'Light' : 'Dark'}
            </button>

            <div className="relative hidden sm:block w-64">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="text"
                value={quickQuery}
                onFocus={() => setQuickOpen(true)}
                onBlur={() => setTimeout(() => setQuickOpen(false), 180)}
                onChange={(e) => {
                  setQuickQuery(e.target.value);
                  setQuickOpen(true);
                }}
                placeholder="Jump to SKU or product..."
                className="w-full rounded-xl border border-zinc-200 dark:border-white/10 bg-[#F7FAF8] dark:bg-white/5 py-1.5 pl-8 pr-3 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-[#1B8A3E] focus:bg-white dark:focus:bg-[#121815] focus:outline-none"
              />
              {quickOpen && quickMatches.length > 0 && (
                <div className="absolute right-0 mt-1.5 w-80 rounded-2xl border border-zinc-200 dark:border-white/15 bg-white dark:bg-[#121815] p-1.5 shadow-xl z-50">
                  {quickMatches.map((p) => (
                    <div
                      key={p.sku}
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-xs hover:bg-[#F4FAF5] dark:hover:bg-white/5"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100 truncate">{p.product_name}</div>
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {p.sku} · ₹{p.current_price_inr} ({p.gross_margin_pct.toFixed(1)}%)
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onMouseDown={() => handleNavigate('recommendations', p.sku)}
                          className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[#1B8A3E] dark:text-emerald-400 bg-[#EAF7EE] dark:bg-emerald-500/15 hover:bg-emerald-100"
                        >
                          Rec
                        </button>
                        <button
                          onMouseDown={() => handleNavigate('simulator', p.sku)}
                          className="rounded-lg px-2 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-white/10 hover:bg-zinc-200"
                        >
                          Sim
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 lg:hidden">
              <button
                onClick={toggleTheme}
                aria-label="Toggle dark theme"
                className="inline-flex items-center justify-center rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/5 p-2 text-zinc-700 dark:text-zinc-200"
              >
                {darkMode ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
              </button>
              <button
                onClick={handleResetDemo}
                disabled={resetting}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-white/10 bg-white dark:bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200"
              >
                <RotateCcw className={`h-3.5 w-3.5 ${resetting ? 'animate-spin' : ''}`} />
                Reset
              </button>
            </div>
          </div>
        </header>

        <div key={activeTab} className="p-6 max-w-7xl mx-auto animate-fade-up">
          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-28 rounded-2xl saas-card p-4 animate-pulse">
                  <div className="h-3 w-24 rounded bg-zinc-200" />
                  <div className="mt-4 h-7 w-16 rounded bg-zinc-200" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
              <div className="font-semibold">Backend Connection Error</div>
              <p className="mt-1 text-xs">{error}</p>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && dashboard && (
                <DashboardView
                  data={dashboard}
                  recommendations={recommendations}
                  onNavigate={handleNavigate}
                  onRefresh={loadAll}
                  onNotify={notify}
                />
              )}
              {activeTab === 'products' && (
                <ProductsView
                  products={products}
                  onRefresh={loadAll}
                  onSimulate={(sku) => handleNavigate('simulator', sku)}
                />
              )}
              {activeTab === 'competitors' && (
                <CompetitorsView comparisons={comparisons} onRefresh={loadAll} />
              )}
              {activeTab === 'recommendations' && (
                <RecommendationsView
                  recommendations={recommendations}
                  highlightSku={focusSku}
                  initialFilter={recFilter}
                  onRefresh={loadAll}
                  onSimulate={(sku) => handleNavigate('simulator', sku)}
                  onNotify={notify}
                />
              )}
              {activeTab === 'simulator' && (
                <SimulatorView
                  products={products}
                  recommendations={recommendations}
                  initialSku={focusSku}
                  onRefresh={loadAll}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </div>
      </main>

      {/* Toast Notifications */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-toast flex items-center gap-2.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-medium text-white shadow-xl"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>{t.message}</span>
            <button
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="text-zinc-400 hover:text-white ml-1"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
