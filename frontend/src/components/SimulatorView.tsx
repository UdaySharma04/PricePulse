import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api';
import type { Product, Recommendation } from '../types';

interface Props {
  products: Product[];
  recommendations: Recommendation[];
  initialSku?: string | null;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export const SimulatorView: React.FC<Props> = ({
  products,
  recommendations,
  initialSku,
  onRefresh,
  onNotify,
}) => {
  const [selectedSku, setSelectedSku] = useState<string>(
    initialSku || products[0]?.sku || 'GL009'
  );
  const product = products.find((p) => p.sku === selectedSku) || products[0];
  const rec = recommendations.find((r) => r.sku === selectedSku);

  const [testPrice, setTestPrice] = useState<number>(
    rec?.recommended_price_inr || product?.current_price_inr || 400
  );
  const [demandScenarioPct, setDemandScenarioPct] = useState<number>(0);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (initialSku) {
      setSelectedSku(initialSku);
    }
  }, [initialSku]);

  useEffect(() => {
    if (product) {
      const r = recommendations.find((x) => x.sku === product.sku);
      setTestPrice(r ? r.recommended_price_inr : product.current_price_inr);
      setDemandScenarioPct(0);
    }
  }, [selectedSku, products.length]);

  const cost = product?.cost_inr || 0;
  const oldPrice = product?.current_price_inr || 0;
  const minAllowed = product?.min_allowed_price_inr || 0;

  const sliderMin = Math.max(1, Math.floor(cost * 0.8));
  const sliderMax = Math.ceil(Math.max(oldPrice, rec?.market_max_inr || oldPrice) * 1.4);
  const avgMonthlyUnits = rec?.avg_monthly_units || Math.round((product?.units_sold_3m || 150) / 3) || 50;

  const curveData = useMemo(() => {
    if (!product) return [];
    const points = [];
    const steps = 14;
    const stepSize = Math.max(1, (sliderMax - sliderMin) / steps);
    for (let i = 0; i <= steps; i++) {
      const p = Math.round(sliderMin + i * stepSize);
      const margin = p > 0 ? ((p - cost) / p) * 100 : 0;
      const units = Math.max(0, Math.round(avgMonthlyUnits * (1 + demandScenarioPct / 100)));
      const monthlyProfit = Math.round((p - cost) * units);
      points.push({
        price: p,
        margin: Number(margin.toFixed(1)),
        monthlyProfit,
      });
    }
    return points;
  }, [product, sliderMin, sliderMax, cost, avgMonthlyUnits, demandScenarioPct]);

  if (!product) {
    return <div className="p-6 text-sm text-zinc-500">No products available to simulate.</div>;
  }

  const oldProfit = oldPrice - cost;
  const newProfit = testPrice - cost;
  const profitDiff = newProfit - oldProfit;

  const oldMargin = oldPrice > 0 ? ((oldPrice - cost) / oldPrice) * 100 : 0;
  const newMargin = testPrice > 0 ? ((testPrice - cost) / testPrice) * 100 : 0;
  const marginDiff = newMargin - oldMargin;

  const simulatedUnits = Math.max(0, Math.round(avgMonthlyUnits * (1 + demandScenarioPct / 100)));
  const oldMonthlyProfit = oldProfit * avgMonthlyUnits;
  const newMonthlyProfit = newProfit * simulatedUnits;
  const monthlyProfitDiff = newMonthlyProfit - oldMonthlyProfit;

  const guardrailOk = testPrice >= minAllowed;

  const handleApplyPrice = async () => {
    if (!guardrailOk) return;
    setApplying(true);
    try {
      await api.updateProduct(product.sku, { current_price_inr: testPrice });
      await onRefresh();
      onNotify(`Updated ${product.product_name} price to ₹${testPrice}`);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
        <Info className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
        <div>
          <span className="font-semibold">Interactive Price Simulation:</span> Projected unit demand and monthly
          profit impacts are <strong>simulations</strong> based on your historical sales and scenario inputs — not
          guaranteed results.
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl saas-card p-6 lg:col-span-5 space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Select Product
            </label>
            <select
              value={selectedSku}
              onChange={(e) => setSelectedSku(e.target.value)}
              className="mt-2 w-full rounded-lg border border-[#E6E4DD] bg-[#FAF9F6] px-3 py-2.5 text-sm font-medium text-zinc-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
            >
              {products.map((p) => (
                <option key={p.sku} value={p.sku}>
                  {p.sku} — {p.product_name} (₹{p.current_price_inr})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#FAF9F6] border border-[#E6E4DD] p-3 text-xs tabular-nums">
            <div>
              <div className="text-zinc-500">Cost Price</div>
              <div className="font-semibold text-zinc-900">₹{cost}</div>
            </div>
            <div>
              <div className="text-zinc-500">Market Median</div>
              <div className="font-semibold text-zinc-900">
                {rec?.market_median_inr ? `₹${rec.market_median_inr}` : 'N/A'}
              </div>
            </div>
            <div>
              <div className="text-zinc-500">Min Allowed</div>
              <div className="font-semibold text-emerald-700">₹{Math.ceil(minAllowed)}</div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Test Selling Price (₹)
              </label>
              <input
                type="number"
                value={testPrice}
                onChange={(e) => setTestPrice(Number(e.target.value))}
                className="w-24 rounded-lg border border-[#E6E4DD] px-2.5 py-1 text-right text-sm font-semibold text-zinc-900 tabular-nums focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <input
              type="range"
              min={sliderMin}
              max={sliderMax}
              step={1}
              value={testPrice}
              onChange={(e) => setTestPrice(Number(e.target.value))}
              className="mt-3 w-full accent-emerald-600 cursor-pointer"
            />
            <div className="mt-1 flex justify-between text-[11px] text-zinc-400 tabular-nums">
              <span>₹{sliderMin}</span>
              <button
                type="button"
                onClick={() => rec && setTestPrice(rec.recommended_price_inr)}
                className="text-emerald-700 font-medium hover:underline"
              >
                Use Recommended (₹{rec?.recommended_price_inr || oldPrice})
              </button>
              <span>₹{sliderMax}</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Demand Volume Scenario
              </label>
              <span className="text-xs font-semibold text-zinc-700 tabular-nums">
                {demandScenarioPct >= 0 ? '+' : ''}
                {demandScenarioPct}% ({simulatedUnits} units/mo)
              </span>
            </div>
            <input
              type="range"
              min={-30}
              max={40}
              step={5}
              value={demandScenarioPct}
              onChange={(e) => setDemandScenarioPct(Number(e.target.value))}
              className="mt-2 w-full accent-zinc-700 cursor-pointer"
            />
            <div className="mt-1 flex justify-between text-[11px] text-zinc-400 tabular-nums">
              <span>-30% sales</span>
              <span>Baseline ({avgMonthlyUnits}/mo)</span>
              <span>+40% sales</span>
            </div>
          </div>

          {!guardrailOk ? (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <strong>Guardrail Violation:</strong> ₹{testPrice} is below your minimum acceptable margin of{' '}
                {product.min_margin_pct}% (₹{Math.ceil(minAllowed)}). Applying this price is blocked.
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Guardrail Compliant: Margin stays above {product.min_margin_pct}%.</span>
            </div>
          )}

          <button
            disabled={!guardrailOk || applying || testPrice === oldPrice}
            onClick={handleApplyPrice}
            className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-40 transition-colors"
          >
            {applying ? 'Applying Price...' : `Apply Test Price (₹${testPrice})`}
          </button>
        </div>

        <div className="rounded-xl saas-card p-6 lg:col-span-7 space-y-6">
          <div>
            <h3 className="text-base font-semibold text-zinc-900">Instant Profit &amp; Margin Impact</h3>
            <p className="text-xs text-zinc-500">Live comparison between current price and simulated price</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 tabular-nums">
            <div className="rounded-xl border border-[#E6E4DD] bg-[#FAF9F6] p-4">
              <div className="text-xs font-medium text-zinc-500">Previous Price</div>
              <div className="mt-1 text-2xl font-bold text-zinc-900">₹{oldPrice}</div>
              <div className="mt-3 space-y-1 text-xs text-zinc-600">
                <div className="flex justify-between">
                  <span>Gross Profit / Unit:</span>
                  <span className="font-semibold text-zinc-900">₹{oldProfit.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Gross Margin:</span>
                  <span className="font-semibold text-zinc-900">{oldMargin.toFixed(2)}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Est. Monthly Profit:</span>
                  <span className="font-semibold text-zinc-900">
                    ₹{Math.round(oldMonthlyProfit).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>

            <div
              className={`rounded-xl border p-4 transition-colors ${
                guardrailOk ? 'border-emerald-200 bg-emerald-50/50' : 'border-rose-200 bg-rose-50/50'
              }`}
            >
              <div className="text-xs font-medium text-zinc-600">Simulated Test Price</div>
              <div className={`mt-1 text-2xl font-bold ${guardrailOk ? 'text-emerald-700' : 'text-rose-700'}`}>
                ₹{testPrice}
              </div>
              <div className="mt-3 space-y-1 text-xs text-zinc-700">
                <div className="flex justify-between">
                  <span>New Gross Profit / Unit:</span>
                  <span className="font-semibold">₹{newProfit.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>New Gross Margin:</span>
                  <span className="font-semibold">{newMargin.toFixed(2)}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Simulated Monthly Profit:</span>
                  <span className="font-semibold">
                    ₹{Math.round(newMonthlyProfit).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E6E4DD] p-4 tabular-nums">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-xs text-zinc-500">Profit / Unit Diff</div>
                <div className={`mt-1 text-lg font-bold ${profitDiff >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {profitDiff >= 0 ? '+' : ''}₹{profitDiff.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">Margin Diff</div>
                <div className={`mt-1 text-lg font-bold ${marginDiff >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {marginDiff >= 0 ? '+' : ''}
                  {marginDiff.toFixed(2)} pts
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">Monthly Profit Impact</div>
                <div className={`mt-1 text-lg font-bold ${monthlyProfitDiff >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {monthlyProfitDiff >= 0 ? '+' : ''}₹{Math.round(monthlyProfitDiff).toLocaleString('en-IN')}
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Simulated Monthly Profit Curve (₹)
              </h4>
              <span className="text-[11px] text-zinc-400">At {simulatedUnits} units/mo scenario</span>
            </div>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={curveData} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="profitFillHuman" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                  <XAxis dataKey="price" tick={{ fontSize: 11, fill: '#71717a' }} unit="₹" />
                  <YAxis tick={{ fontSize: 11, fill: '#71717a' }} />
                  <Tooltip
                    formatter={(value: any, name: any) =>
                      name === 'monthlyProfit'
                        ? [`₹${Number(value).toLocaleString('en-IN')}`, 'Simulated Monthly Profit']
                        : [`${value}%`, 'Margin']
                    }
                    labelFormatter={(label) => `Price: ₹${label}`}
                  />
                  <ReferenceLine
                    x={Math.round(minAllowed)}
                    stroke="#e11d48"
                    strokeDasharray="3 3"
                    label={{ value: 'Min Floor', position: 'top', fontSize: 10, fill: '#e11d48' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="monthlyProfit"
                    stroke="#059669"
                    strokeWidth={2}
                    fill="url(#profitFillHuman)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {newProfit < 0 && (
            <div className="flex items-center gap-2 text-xs text-rose-600">
              <AlertTriangle className="h-4 w-4" />
              Warning: This test price is below your product cost (selling at a loss).
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
