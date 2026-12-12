import React, { useRef, useState } from 'react';
import {
  Check,
  Info,
  RefreshCw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../api';
import type { CompetitorComparison } from '../types';

interface Props {
  comparisons: CompetitorComparison[];
  onRefresh: () => Promise<void>;
}

export const CompetitorsView: React.FC<Props> = ({ comparisons, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [expandedSku, setExpandedSku] = useState<string | null>(comparisons[0]?.sku || null);
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = comparisons.filter(
    (c) =>
      !search ||
      c.product_name.toLowerCase().includes(search.toLowerCase()) ||
      c.sku.toLowerCase().includes(search.toLowerCase())
  );

  const handleMatchDecision = async (matchId: number, status: 'confirmed' | 'rejected') => {
    await api.updateMatchStatus(matchId, status);
    await onRefresh();
  };

  const handleRematch = async () => {
    const res = await api.rematchAll();
    setMsg(`Re-ran fuzzy matching: ${res.matched_count} competitor listings matched.`);
    await onRefresh();
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.importCompetitorsCsv(file);
      setMsg(`Imported ${res.imported_count} competitor listings and matched ${res.matched_count} items.`);
      await onRefresh();
    } catch (err: any) {
      setMsg(`Upload failed: ${err.message}`);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-xs text-sky-900">
        <Info className="h-4 w-4 shrink-0 text-sky-600 mt-0.5" />
        <div>
          <span className="font-semibold">Demonstration &amp; Legal Data Notice:</span> Competitor listings are
          synthetic demonstration data (or user-uploaded CSVs). Every price shows its source and collection date.
          Pack sizes are automatically normalized to your product&apos;s unit size (e.g., 1kg vs 500g) before comparing.
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl saas-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products or SKUs..."
            className="w-full rounded-lg border border-[#E6E4DD] bg-[#FAF9F6] py-2 pl-9 pr-3 text-sm focus:border-emerald-600 focus:bg-white focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleRematch}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E4DD] bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Re-run Fuzzy Match
          </button>
          <input ref={fileRef} type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Competitor CSV
          </button>
        </div>
      </div>

      {msg && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          <span>{msg}</span>
          <button onClick={() => setMsg(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="space-y-3">
        {filtered.map((c) => {
          const isOpen = expandedSku === c.sku;
          const diffColor =
            c.price_diff_pct === null
              ? 'text-zinc-500'
              : c.price_diff_pct >= 8
              ? 'text-amber-600'
              : c.price_diff_pct <= -7
              ? 'text-sky-600'
              : 'text-emerald-600';

          return (
            <div key={c.sku} className="rounded-xl saas-card overflow-hidden">
              <button
                onClick={() => setExpandedSku(isOpen ? null : c.sku)}
                className="flex w-full flex-wrap items-center justify-between gap-4 px-5 py-4 text-left hover:bg-[#FAF9F6] transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-900">{c.product_name}</span>
                    <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600">
                      {c.sku} · {c.pack_size}
                      {c.unit}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-zinc-500">
                    {c.listings.length} matched competitor listing{c.listings.length === 1 ? '' : 's'}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-6 text-right tabular-nums">
                  <div>
                    <div className="text-[11px] text-zinc-500">Your Price</div>
                    <div className="text-sm font-semibold text-zinc-900">₹{c.your_price_inr}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-500">Market Low</div>
                    <div className="text-sm font-medium text-zinc-700">
                      {c.market_low_inr !== null ? `₹${c.market_low_inr}` : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-500">Market Median</div>
                    <div className="text-sm font-semibold text-zinc-900">
                      {c.market_median_inr !== null ? `₹${c.market_median_inr}` : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-zinc-500">Market High</div>
                    <div className="text-sm font-medium text-zinc-700">
                      {c.market_high_inr !== null ? `₹${c.market_high_inr}` : '—'}
                    </div>
                  </div>
                  <div className="min-w-[85px]">
                    <div className="text-[11px] text-zinc-500">Vs. Median</div>
                    <div className={`text-sm font-semibold ${diffColor}`}>
                      {c.price_diff_pct !== null
                        ? `${c.price_diff_pct > 0 ? '+' : ''}${c.price_diff_pct}%`
                        : 'No Match'}
                    </div>
                  </div>
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-zinc-100 bg-[#FAF9F6] px-5 py-3">
                  {c.listings.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-2">No comparable competitor listings matched yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full text-xs tabular-nums">
                        <thead>
                          <tr className="text-left text-zinc-500 border-b border-zinc-200">
                            <th className="py-2 pr-3 font-medium">Competitor</th>
                            <th className="py-2 pr-3 font-medium">Matched Listing</th>
                            <th className="py-2 pr-3 font-medium">Raw Pack Price</th>
                            <th className="py-2 pr-3 font-medium">
                              Unit-Normalized ({c.pack_size}
                              {c.unit})
                            </th>
                            <th className="py-2 pr-3 font-medium">Match Score</th>
                            <th className="py-2 pr-3 font-medium">Source &amp; Date</th>
                            <th className="py-2 text-right font-medium">Confirm Match</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200/70">
                          {c.listings.map((l) => (
                            <tr
                              key={l.match_id}
                              className={l.match_status === 'rejected' ? 'opacity-50 line-through' : ''}
                            >
                              <td className="py-2.5 pr-3 font-medium text-zinc-900">
                                {l.competitor}
                                {!l.in_stock && (
                                  <span className="ml-1.5 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] text-rose-600">
                                    Out of Stock
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 pr-3 text-zinc-700">{l.listing_title}</td>
                              <td className="py-2.5 pr-3 text-zinc-600">
                                ₹{l.price_inr} ({l.pack_size}
                                {l.unit})
                              </td>
                              <td className="py-2.5 pr-3 font-semibold text-zinc-900">
                                ₹{l.normalized_price_inr}
                              </td>
                              <td className="py-2.5 pr-3">
                                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                                  {l.similarity_score}%
                                </span>
                              </td>
                              <td className="py-2.5 pr-3 text-zinc-500">
                                <div>{l.source_type === 'synthetic_demo' ? 'Synthetic Demo' : 'CSV Upload'}</div>
                                <div className="text-[10px] text-zinc-400">{l.observed_date}</div>
                              </td>
                              <td className="py-2.5 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    onClick={() => handleMatchDecision(l.match_id, 'confirmed')}
                                    title="Confirm Match"
                                    className={`rounded p-1 ${
                                      l.match_status === 'confirmed'
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-emerald-50 hover:text-emerald-700'
                                    }`}
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleMatchDecision(l.match_id, 'rejected')}
                                    title="Reject Match"
                                    className={`rounded p-1 ${
                                      l.match_status === 'rejected'
                                        ? 'bg-rose-600 text-white'
                                        : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-rose-50 hover:text-rose-700'
                                    }`}
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
