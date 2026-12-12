import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Lightbulb,
  Package,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api';
import type { RecFilter, Tab } from '../App';
import type { DashboardData, Recommendation } from '../types';

interface Props {
  data: DashboardData;
  recommendations: Recommendation[];
  onNavigate: (tab: Tab, sku?: string, filter?: RecFilter) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const CustomTooltip = ({ active, payload, label, suffix = '' }: any) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 shadow-lg text-xs">
      {label && <div className="font-semibold text-zinc-900 mb-1">{label}</div>}
      <div className="space-y-1">
        {payload.map((entry: any, idx: number) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-zinc-600">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color || entry.payload?.fill }} />
              {entry.name}
            </span>
            <span className="font-semibold text-zinc-900 tabular-nums">
              {suffix === '₹' ? `₹${entry.value}` : `${entry.value}${suffix}`}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const DashboardView: React.FC<Props> = ({
  data,
  recommendations,
  onNavigate,
  onRefresh,
  onNotify,
}) => {
  const { margin_chart, alerts, business_insights, success_metrics } = data;

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [acceptingSku, setAcceptingSku] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<'price' | 'margin'>('price');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(recommendations.map((r) => r.category))).sort()],
    [recommendations]
  );

  const scopedRecs = useMemo(
    () =>
      selectedCategory === 'All'
        ? recommendations
        : recommendations.filter((r) => r.category === selectedCategory),
    [recommendations, selectedCategory]
  );

  const liveKpis = useMemo(() => {
    const n = scopedRecs.length || 1;
    const avgMargin = scopedRecs.reduce((s, r) => s + r.current_margin_pct, 0) / n;
    const expMargin = scopedRecs.reduce((s, r) => s + r.expected_margin_pct, 0) / n;
    const overpriced = scopedRecs.filter((r) => r.price_vs_median_pct >= 8.0).length;
    const underpriced = scopedRecs.filter((r) => r.price_vs_median_pct <= -7.0).length;
    const attention = scopedRecs.filter(
      (r) => r.action !== 'MAINTAIN' || r.low_stock || !r.guardrail_compliant
    ).length;
    const profitGain = scopedRecs
      .filter((r) => r.action !== 'MAINTAIN')
      .reduce((s, r) => s + r.projected_monthly_profit_delta_inr, 0);

    return {
      total: scopedRecs.length,
      avgMargin: Number(avgMargin.toFixed(1)),
      marginDelta: Number((expMargin - avgMargin).toFixed(1)),
      overpriced,
      underpriced,
      attention,
      profitGain: Math.round(profitGain),
    };
  }, [scopedRecs]);

  const liveDistribution = useMemo(() => {
    const below = scopedRecs.filter((r) => r.market_median_inr && r.price_vs_median_pct <= -7.0).length;
    const comp = scopedRecs.filter(
      (r) => r.market_median_inr && r.price_vs_median_pct > -7.0 && r.price_vs_median_pct < 8.0
    ).length;
    const above = scopedRecs.filter((r) => r.market_median_inr && r.price_vs_median_pct >= 8.0).length;
    return [
      { bucket: 'Underpriced (>7% below)', count: below, fill: '#0ea5e9' },
      { bucket: 'Competitive Range', count: comp, fill: '#1B8A3E' },
      { bucket: 'Overpriced (>8% above)', count: above, fill: '#f59e0b' },
    ];
  }, [scopedRecs]);

  const liveCompetitorChart = useMemo(() => {
    return [...scopedRecs]
      .filter((r) => r.market_median_inr !== null)
      .sort((a, b) => Math.abs(b.price_vs_median_pct) - Math.abs(a.price_vs_median_pct))
      .slice(0, 8)
      .map((r) => ({
        name: r.product_name.length > 16 ? `${r.product_name.slice(0, 16)}…` : r.product_name,
        your_price: r.current_price_inr,
        market_median: r.market_median_inr,
        recommended_price: r.recommended_price_inr,
      }));
  }, [scopedRecs]);

  const liveActionable = useMemo(() => {
    return [...scopedRecs]
      .filter((r) => r.action !== 'MAINTAIN')
      .sort(
        (a, b) =>
          Math.abs(b.projected_monthly_profit_delta_inr) -
          Math.abs(a.projected_monthly_profit_delta_inr)
      )
      .slice(0, 6);
  }, [scopedRecs]);

  const handleQuickAccept = async (sku: string, name: string, price: number) => {
    setAcceptingSku(sku);
    try {
      await api.decideRecommendation(sku, 'accepted');
      await onRefresh();
      onNotify(`Applied ₹${price} to ${name}`);
    } finally {
      setAcceptingSku(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Live Category Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-[#1B8A3E] text-white shadow-sm'
                    : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                }`}
              >
                {cat === 'All' ? 'All Categories' : cat}
              </button>
            );
          })}
        </div>
        <div className="text-xs text-zinc-500 tabular-nums">
          Showing <strong className="text-zinc-900">{liveKpis.total}</strong> products
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <button
          onClick={() => onNavigate('products')}
          className="group text-left rounded-2xl saas-card saas-card-interactive p-4"
        >
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Products</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EAF7EE] text-[#1B8A3E]">
              <Package className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="font-heading mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
            {liveKpis.total}
          </div>
          <p className="mt-1 text-xs text-zinc-500 group-hover:text-[#1B8A3E]">Open catalogue →</p>
        </button>

        <div className="rounded-2xl saas-card p-4">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Avg Margin</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EAF7EE] text-[#1B8A3E]">
              <TrendingUp className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="font-heading mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
            {liveKpis.avgMargin}%
          </div>
          <p className="mt-1 text-xs text-[#1B8A3E] font-medium tabular-nums">
            {liveKpis.marginDelta >= 0 ? '+' : ''}
            {liveKpis.marginDelta} pts potential
          </p>
        </div>

        <button
          onClick={() => onNavigate('recommendations', undefined, 'DECREASE')}
          className="group text-left rounded-2xl saas-card saas-card-interactive p-4"
        >
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Overpriced</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <TrendingDown className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="font-heading mt-2 text-2xl font-bold text-amber-600 tabular-nums">
            {liveKpis.overpriced}
          </div>
          <p className="mt-1 text-xs text-zinc-500 group-hover:text-amber-700">Review cuts →</p>
        </button>

        <button
          onClick={() => onNavigate('recommendations', undefined, 'INCREASE')}
          className="group text-left rounded-2xl saas-card saas-card-interactive p-4"
        >
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Underpriced</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="font-heading mt-2 text-2xl font-bold text-sky-600 tabular-nums">
            {liveKpis.underpriced}
          </div>
          <p className="mt-1 text-xs text-zinc-500 group-hover:text-sky-700">Capture margin →</p>
        </button>

        <button
          onClick={() => onNavigate('recommendations', undefined, 'ALL')}
          className="group text-left rounded-2xl saas-card saas-card-interactive p-4"
        >
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Needs Action</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-500">
              <AlertTriangle className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="font-heading mt-2 text-2xl font-bold text-zinc-900 tabular-nums">
            {liveKpis.attention}
          </div>
          <p className="mt-1 text-xs text-zinc-500 group-hover:text-rose-600">Inspect queue →</p>
        </button>

        <button
          onClick={() => onNavigate('simulator')}
          className="group text-left rounded-2xl border border-emerald-200 bg-[#EAF7EE] p-4 hover:bg-emerald-100/70 transition-colors shadow-sm"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-[#1B8A3E]">
            <span>Simulated Lift</span>
            <ShieldCheck className="h-4 w-4 text-[#1B8A3E]" />
          </div>
          <div className="font-heading mt-2 text-2xl font-bold text-[#1B8A3E] tabular-nums">
            +₹{liveKpis.profitGain.toLocaleString('en-IN')}
          </div>
          <p className="mt-1 text-xs text-[#1B8A3E]/90">Monthly est. →</p>
        </button>
      </div>

      {/* Verification Metrics Strip */}
      <div className="rounded-2xl saas-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF7EE] text-[#1B8A3E]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">Model &amp; Guardrail Verification</h3>
            <p className="text-xs text-zinc-500">Calculated directly from live dataset &amp; 30-pair matching benchmark</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-6 tabular-nums text-xs">
          <div>
            <div className="text-zinc-500">Match Accuracy</div>
            <div className="text-sm font-bold text-zinc-900">
              {success_metrics.product_match_accuracy_pct}% ({success_metrics.benchmark_pairs_evaluated} pairs)
            </div>
          </div>
          <div>
            <div className="text-zinc-500">Guardrail Compliance</div>
            <div className="text-sm font-bold text-[#1B8A3E]">{success_metrics.guardrail_compliance_pct}%</div>
          </div>
          <div>
            <div className="text-zinc-500">Time to First Rec</div>
            <div className="flex items-center gap-1 text-sm font-bold text-zinc-900">
              <Clock className="h-3.5 w-3.5 text-zinc-400" />
              {success_metrics.time_to_first_recommendation_sec}s
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl saas-card p-5">
          <h3 className="text-sm font-semibold text-zinc-900">Price Position</h3>
          <p className="text-xs text-zinc-500">
            {selectedCategory === 'All' ? 'Full catalogue' : selectedCategory} vs. market median
          </p>
          <div className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={liveDistribution}
                  dataKey="count"
                  nameKey="bucket"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {liveDistribution.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip suffix=" SKUs" />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl saas-card p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">
                {chartMode === 'price'
                  ? 'Top Price Gaps vs. Market Median'
                  : 'Gross Margin by Category (Current vs. Expected)'}
              </h3>
              <p className="text-xs text-zinc-500">
                {chartMode === 'price'
                  ? 'Unit-normalized comparison in ₹'
                  : 'Average category margin % before and after recommendations'}
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-zinc-200 bg-[#F7FAF8] p-0.5 text-xs">
              <button
                onClick={() => setChartMode('price')}
                className={`rounded-lg px-3 py-1 font-medium transition-colors ${
                  chartMode === 'price' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                Price Gaps
              </button>
              <button
                onClick={() => setChartMode('margin')}
                className={`rounded-lg px-3 py-1 font-medium transition-colors ${
                  chartMode === 'margin' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                Category Margins
              </button>
            </div>
          </div>

          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              {chartMode === 'price' ? (
                <BarChart data={liveCompetitorChart} margin={{ top: 10, right: 12, left: 0, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#71717a' }} angle={-15} textAnchor="end" height={45} />
                  <YAxis tick={{ fontSize: 11, fill: '#71717a' }} unit="₹" />
                  <Tooltip content={<CustomTooltip suffix="₹" />} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="your_price" name="Your Price" fill="#18181b" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="market_median" name="Market Median" fill="#cbd5e1" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="recommended_price" name="Recommended" fill="#1B8A3E" radius={[5, 5, 0, 0]} />
                </BarChart>
              ) : (
                <BarChart data={margin_chart} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#71717a' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#71717a' }} unit="%" />
                  <Tooltip content={<CustomTooltip suffix="%" />} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="current_margin" name="Current Margin" fill="#cbd5e1" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="expected_margin" name="Expected Margin" fill="#1B8A3E" radius={[5, 5, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Plain-Language Insights */}
      <div className="rounded-2xl saas-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EAF7EE] text-[#1B8A3E]">
            <Lightbulb className="h-4 w-4" />
          </span>
          <h3 className="text-sm font-semibold text-zinc-900">Plain-Language Business Insights</h3>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-sky-900">Losing Potential Profit</h4>
            <ul className="mt-2.5 space-y-2">
              {business_insights.losing_profit.map((item) => (
                <li key={item.sku} className="text-xs">
                  <button
                    onClick={() => onNavigate('recommendations', item.sku)}
                    className="font-semibold text-zinc-900 hover:underline text-left"
                  >
                    {item.name}
                  </button>
                  <div className="text-sky-800 tabular-nums">{item.summary}</div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-900">Overpriced &amp; Slowing</h4>
            <ul className="mt-2.5 space-y-2">
              {business_insights.overpriced.map((item) => (
                <li key={item.sku} className="text-xs">
                  <button
                    onClick={() => onNavigate('recommendations', item.sku)}
                    className="font-semibold text-zinc-900 hover:underline text-left"
                  >
                    {item.name}
                  </button>
                  <div className="text-amber-800 tabular-nums">{item.summary}</div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-emerald-100 bg-[#EAF7EE]/70 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#1B8A3E]">Healthy Margins</h4>
            <ul className="mt-2.5 space-y-2">
              {business_insights.healthy.map((item) => (
                <li key={item.sku} className="text-xs">
                  <span className="font-semibold text-zinc-900">{item.name}</span>
                  <div className="text-[#1B8A3E] tabular-nums">{item.summary}</div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Quick-Action Queue + Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl saas-card p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">Quick-Action Queue</h3>
              <p className="text-xs text-zinc-500">Top opportunities {selectedCategory !== 'All' ? `in ${selectedCategory}` : ''}</p>
            </div>
            <button
              onClick={() => onNavigate('recommendations')}
              className="text-xs font-semibold text-[#1B8A3E] hover:underline"
            >
              Review all →
            </button>
          </div>
          <div className="divide-y divide-zinc-100">
            {liveActionable.map((rec) => (
              <div key={rec.sku} className="flex items-center justify-between py-3 gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onNavigate('recommendations', rec.sku)}
                      className="text-sm font-medium text-zinc-900 hover:text-[#1B8A3E] truncate"
                    >
                      {rec.product_name}
                    </button>
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        rec.action === 'INCREASE'
                          ? 'bg-[#EAF7EE] text-[#1B8A3E]'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {rec.action === 'INCREASE' ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                      {rec.action}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                    ₹{rec.current_price_inr} → <strong className="text-zinc-900">₹{rec.recommended_price_inr}</strong> · Margin{' '}
                    {rec.current_margin_pct}% → {rec.expected_margin_pct}%
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {rec.decision_status !== 'accepted' && (
                    <button
                      disabled={acceptingSku === rec.sku}
                      onClick={() => handleQuickAccept(rec.sku, rec.product_name, rec.recommended_price_inr)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#1B8A3E] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#157332] disabled:opacity-50"
                    >
                      <Check className="h-3 w-3" />
                      Accept
                    </button>
                  )}
                  <button
                    onClick={() => onNavigate('simulator', rec.sku)}
                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                  >
                    Simulate
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl saas-card p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">Pricing &amp; Inventory Alerts</h3>
              <p className="text-xs text-zinc-500">Items needing immediate review</p>
            </div>
            <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 tabular-nums">
              {alerts.length} active
            </span>
          </div>
          <div className="space-y-2.5">
            {alerts.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-zinc-500 py-8 justify-center">
                <CheckCircle2 className="h-4 w-4 text-[#1B8A3E]" />
                No urgent pricing alerts.
              </div>
            ) : (
              alerts.map((al, i) => (
                <button
                  key={`${al.sku}-${i}`}
                  onClick={() => onNavigate('recommendations', al.sku)}
                  className={`w-full text-left rounded-xl border p-3 transition-colors ${
                    al.severity === 'high'
                      ? 'border-rose-200 bg-rose-50/50 hover:bg-rose-50'
                      : al.severity === 'medium'
                      ? 'border-sky-200 bg-sky-50/50 hover:bg-sky-50'
                      : 'border-amber-200 bg-amber-50/50 hover:bg-amber-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-900">
                      {al.product_name} ({al.sku})
                    </span>
                    <span className="text-[11px] font-medium text-zinc-600">{al.type}</span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-600">{al.message}</p>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
