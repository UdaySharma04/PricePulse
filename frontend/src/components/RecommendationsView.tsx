import React, { useEffect, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Minus,
  Search,
  ShieldCheck,
  Sliders,
  X,
} from 'lucide-react';
import { api } from '../api';
import type { RecFilter } from '../App';
import type { Recommendation } from '../types';

interface Props {
  recommendations: Recommendation[];
  highlightSku?: string | null;
  initialFilter?: RecFilter;
  onRefresh: () => Promise<void>;
  onSimulate: (sku: string) => void;
  onNotify: (msg: string) => void;
}

export const RecommendationsView: React.FC<Props> = ({
  recommendations,
  highlightSku,
  initialFilter = 'ALL',
  onRefresh,
  onSimulate,
  onNotify,
}) => {
  const [filter, setFilter] = useState<RecFilter>(initialFilter);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'impact' | 'gap' | 'margin'>('impact');
  const [busySku, setBusySku] = useState<string | null>(null);

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const counts = {
    ALL: recommendations.length,
    INCREASE: recommendations.filter((r) => r.action === 'INCREASE').length,
    DECREASE: recommendations.filter((r) => r.action === 'DECREASE').length,
    MAINTAIN: recommendations.filter((r) => r.action === 'MAINTAIN').length,
  };

  const filtered = recommendations
    .filter((r) => filter === 'ALL' || r.action === filter)
    .filter(
      (r) =>
        !search ||
        r.product_name.toLowerCase().includes(search.toLowerCase()) ||
        r.sku.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => {
      if (highlightSku && a.sku === highlightSku) return -1;
      if (highlightSku && b.sku === highlightSku) return 1;
      if (sortBy === 'impact') {
        return Math.abs(b.projected_monthly_profit_delta_inr) - Math.abs(a.projected_monthly_profit_delta_inr);
      }
      if (sortBy === 'gap') {
        return Math.abs(b.price_vs_median_pct) - Math.abs(a.price_vs_median_pct);
      }
      return b.margin_diff_pts - a.margin_diff_pts;
    });

  const handleDecide = async (rec: Recommendation, status: 'accepted' | 'rejected') => {
    setBusySku(rec.sku);
    try {
      await api.decideRecommendation(rec.sku, status);
      await onRefresh();
      onNotify(
        status === 'accepted'
          ? `Applied ₹${rec.recommended_price_inr} to ${rec.product_name}`
          : `Rejected recommendation for ${rec.product_name}`
      );
    } finally {
      setBusySku(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl saas-card p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {(['ALL', 'INCREASE', 'DECREASE', 'MAINTAIN'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === tab
                  ? 'bg-[#141517] text-white'
                  : 'bg-[#F3F2EE] text-zinc-600 hover:bg-zinc-200'
              }`}
            >
              {tab === 'ALL' ? 'All' : tab} ({counts[tab]})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by product or SKU..."
              className="w-full rounded-lg border border-[#E6E4DD] bg-[#FAF9F6] py-1.5 pl-8 pr-3 text-xs focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="rounded-lg border border-[#E6E4DD] bg-white px-3 py-1.5 text-xs text-zinc-700 focus:border-emerald-600 focus:outline-none"
          >
            <option value="impact">Sort: Profit Impact</option>
            <option value="gap">Sort: Market Gap %</option>
            <option value="margin">Sort: Margin Lift</option>
          </select>
          <div className="hidden xl:flex items-center gap-1.5 text-xs text-emerald-700 font-medium pl-1">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            100% Guardrail
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {filtered.map((rec) => {
          const isHighlighted = highlightSku === rec.sku;
          const badgeStyle =
            rec.action === 'INCREASE'
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : rec.action === 'DECREASE'
              ? 'bg-amber-50 text-amber-700 border-amber-200'
              : 'bg-zinc-100 text-zinc-700 border-zinc-200';

          const prices = [
            rec.min_allowed_price_inr,
            rec.current_price_inr,
            rec.recommended_price_inr,
            rec.market_min_inr ?? rec.current_price_inr,
            rec.market_max_inr ?? rec.current_price_inr,
          ];
          const minBound = Math.min(...prices) * 0.92;
          const maxBound = Math.max(...prices) * 1.08;
          const span = Math.max(1, maxBound - minBound);
          const pos = (val: number) => Math.min(98, Math.max(2, ((val - minBound) / span) * 100));

          return (
            <div
              key={rec.sku}
              className={`rounded-xl saas-card p-5 transition-all ${
                isHighlighted ? 'border-emerald-600 ring-2 ring-emerald-500/20' : ''
              }`}
            >
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex-1 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold text-zinc-900">{rec.product_name}</span>
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600">
                      {rec.sku} · {rec.pack_size}
                      {rec.unit}
                    </span>
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeStyle}`}>
                      {rec.action === 'INCREASE' && <ArrowUpRight className="h-3.5 w-3.5" />}
                      {rec.action === 'DECREASE' && <ArrowDownRight className="h-3.5 w-3.5" />}
                      {rec.action === 'MAINTAIN' && <Minus className="h-3.5 w-3.5" />}
                      {rec.action} PRICE
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        rec.confidence === 'High'
                          ? 'bg-emerald-50 text-emerald-700'
                          : rec.confidence === 'Medium'
                          ? 'bg-sky-50 text-sky-700'
                          : 'bg-zinc-100 text-zinc-600'
                      }`}
                    >
                      {rec.confidence} Confidence
                    </span>
                    {rec.decision_status !== 'pending' && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                          rec.decision_status === 'accepted'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-zinc-200 text-zinc-700'
                        }`}
                      >
                        {rec.decision_status}
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-zinc-700 leading-relaxed">{rec.reason}</p>

                  {rec.market_min_inr !== null && rec.market_max_inr !== null && (
                    <div className="rounded-lg border border-[#E6E4DD] bg-[#FAF9F6] px-3.5 py-2.5">
                      <div className="flex items-center justify-between text-[11px] text-zinc-500 mb-2">
                        <span>Price Position Spectrum</span>
                        <span className="tabular-nums">
                          Market Range: ₹{rec.market_min_inr} – ₹{rec.market_max_inr} (Median ₹{rec.market_median_inr})
                        </span>
                      </div>
                      <div className="relative h-2.5 rounded-full bg-zinc-200">
                        <div
                          className="absolute top-0 h-2.5 rounded-full bg-zinc-300"
                          style={{
                            left: `${pos(rec.market_min_inr)}%`,
                            width: `${Math.max(4, pos(rec.market_max_inr) - pos(rec.market_min_inr))}%`,
                          }}
                        />
                        <div
                          title={`Min Guardrail: ₹${rec.min_allowed_price_inr}`}
                          className="absolute -top-0.5 h-3.5 w-0.5 bg-rose-500"
                          style={{ left: `${pos(rec.min_allowed_price_inr)}%` }}
                        />
                        <div
                          title={`Current Price: ₹${rec.current_price_inr}`}
                          className="absolute -top-1 h-4 w-4 -ml-2 rounded-full border-2 border-white bg-zinc-900 shadow"
                          style={{ left: `${pos(rec.current_price_inr)}%` }}
                        />
                        <div
                          title={`Recommended Price: ₹${rec.recommended_price_inr}`}
                          className="absolute -top-1 h-4 w-4 -ml-2 rounded-full border-2 border-white bg-emerald-600 shadow"
                          style={{ left: `${pos(rec.recommended_price_inr)}%` }}
                        />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-4 text-[10px] text-zinc-500">
                        <span className="flex items-center gap-1">
                          <span className="h-2 w-0.5 bg-rose-500 inline-block" /> Min Floor (₹{Math.ceil(rec.min_allowed_price_inr)})
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="h-2 w-2 rounded-full bg-zinc-900 inline-block" /> Current (₹{rec.current_price_inr})
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="h-2 w-2 rounded-full bg-emerald-600 inline-block" /> Recommended (₹{rec.recommended_price_inr})
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-zinc-500 tabular-nums">
                    <span>
                      Cost: <strong className="text-zinc-700">₹{rec.cost_inr}</strong>
                    </span>
                    <span>
                      3M Sales Trend:{' '}
                      <strong className={rec.sales_trend_pct >= 0 ? 'text-emerald-600' : 'text-rose-600'}>
                        {rec.sales_trend_pct >= 0 ? '+' : ''}
                        {rec.sales_trend_pct}%
                      </strong>
                    </span>
                    <span>
                      Stock: <strong className="text-zinc-700">{rec.stock_units} units</strong>
                    </span>
                    {rec.positioning_advice && (
                      <span className="text-zinc-500 italic">· {rec.positioning_advice}</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#E6E4DD] bg-[#FAF9F6] p-4 lg:w-80 shrink-0 tabular-nums">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <div className="text-zinc-500">Current Price</div>
                      <div className="text-lg font-semibold text-zinc-900">₹{rec.current_price_inr}</div>
                      <div className="text-zinc-500">Margin: {rec.current_margin_pct}%</div>
                    </div>
                    <div>
                      <div className="text-zinc-500">Recommended</div>
                      <div className="text-lg font-bold text-emerald-700">₹{rec.recommended_price_inr}</div>
                      <div className="text-emerald-700 font-medium">
                        Margin: {rec.expected_margin_pct}% ({rec.margin_diff_pts >= 0 ? '+' : ''}
                        {rec.margin_diff_pts} pts)
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E6E4DD] pt-2.5 text-xs">
                    <span className="text-zinc-500">
                      Price Diff:{' '}
                      <strong className="text-zinc-900">
                        {rec.price_diff_inr >= 0 ? '+' : ''}₹{rec.price_diff_inr}
                      </strong>
                    </span>
                    <span className="text-zinc-500">
                      Est. Impact:{' '}
                      <strong className={rec.projected_monthly_profit_delta_inr >= 0 ? 'text-emerald-700' : 'text-amber-700'}>
                        {rec.projected_monthly_profit_delta_inr >= 0 ? '+' : ''}₹
                        {Math.round(rec.projected_monthly_profit_delta_inr).toLocaleString('en-IN')}/mo
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {rec.action !== 'MAINTAIN' && rec.decision_status !== 'accepted' && (
                      <>
                        <button
                          disabled={busySku === rec.sku}
                          onClick={() => handleDecide(rec, 'accepted')}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Accept
                        </button>
                        <button
                          disabled={busySku === rec.sku}
                          onClick={() => handleDecide(rec, 'rejected')}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#E6E4DD] bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => onSimulate(rec.sku)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-[#E6E4DD] bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                    >
                      <Sliders className="h-3.5 w-3.5" />
                      What-If
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
