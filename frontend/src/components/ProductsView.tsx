import React, { useRef, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { api } from '../api';
import type { Product } from '../types';

interface Props {
  products: Product[];
  onRefresh: () => Promise<void>;
  onSimulate: (sku: string) => void;
}

const emptyForm = {
  sku: '',
  product_name: '',
  category: 'Spices',
  pack_size: 250,
  unit: 'g',
  cost_inr: 100,
  current_price_inr: 150,
  stock_units: 100,
  min_margin_pct: 20,
};

export const ProductsView: React.FC<Props> = ({ products, onRefresh, onSimulate }) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSku, setEditingSku] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<any | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const categories = ['All', ...Array.from(new Set(products.map((p) => p.category))).sort()];

  const filtered = products.filter((p) => {
    const matchesSearch =
      !search ||
      p.product_name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase());
    const matchesCat = category === 'All' || p.category === category;
    return matchesSearch && matchesCat;
  });

  const openAdd = () => {
    setEditingSku(null);
    setForm({ ...emptyForm, sku: `GL${String(products.length + 1).padStart(3, '0')}` });
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditingSku(p.sku);
    setForm({
      sku: p.sku,
      product_name: p.product_name,
      category: p.category,
      pack_size: p.pack_size,
      unit: p.unit,
      cost_inr: p.cost_inr,
      current_price_inr: p.current_price_inr,
      stock_units: p.stock_units,
      min_margin_pct: p.min_margin_pct,
    });
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editingSku) {
        await api.updateProduct(editingSku, form);
      } else {
        await api.createProduct(form);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err: any) {
      setError(err.message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (sku: string) => {
    if (!confirm(`Delete product ${sku}?`)) return;
    await api.deleteProduct(sku);
    await onRefresh();
  };

  const handleViewDetail = async (sku: string) => {
    const res = await api.getProductDetail(sku);
    setDetailData(res);
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadMsg('Importing CSV and running competitor matching...');
    try {
      const res = await api.importProductsCsv(file);
      setUploadMsg(`Imported ${res.imported_count} products and matched ${res.matched_count} competitor listings.`);
      await onRefresh();
    } catch (err: any) {
      setUploadMsg(`Import failed: ${err.message}`);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const downloadSampleCsv = () => {
    const csv = [
      'sku,product_name,category,pack_size,unit,cost_inr,current_price_inr,stock_units,min_margin_pct,units_sold',
      'GL041,Organic Cardamom Powder,Spices,100,g,180,295,90,25,65',
      'GL042,Organic Black Sesame Seeds,Superfoods,250,g,85,149,180,22,120',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample_catalogue.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl saas-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name or SKU..."
              className="w-full rounded-lg border border-[#E6E4DD] bg-[#FAF9F6] py-2 pl-9 pr-3 text-sm text-zinc-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-[#E6E4DD] bg-white px-3 py-2 text-sm text-zinc-700 focus:border-emerald-600 focus:outline-none"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={downloadSampleCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E4DD] bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <Download className="h-3.5 w-3.5" />
            Sample CSV
          </button>
          <input ref={fileInputRef} type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E4DD] bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <Upload className="h-3.5 w-3.5" />
            Import CSV
          </button>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Product
          </button>
        </div>
      </div>

      {uploadMsg && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          <span>{uploadMsg}</span>
          <button onClick={() => setUploadMsg(null)} className="text-emerald-700 hover:text-emerald-900">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-xl saas-card">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-sm tabular-nums">
            <thead className="bg-[#FAF9F6] text-xs font-medium text-zinc-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Product</th>
                <th className="px-4 py-3 text-left">Category</th>
                <th className="px-4 py-3 text-right">Cost</th>
                <th className="px-4 py-3 text-right">Selling Price</th>
                <th className="px-4 py-3 text-right">Gross Margin</th>
                <th className="px-4 py-3 text-right">Min Margin</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3 text-right">3M Sold</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white">
              {filtered.map((p) => {
                const belowGuardrail = p.gross_margin_pct < p.min_margin_pct;
                return (
                  <tr key={p.sku} className="hover:bg-[#FAF9F6] transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium text-zinc-900">{p.product_name}</div>
                      <div className="text-xs text-zinc-500">
                        {p.sku} · {p.pack_size}
                        {p.unit}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                        {p.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-zinc-600">₹{p.cost_inr}</td>
                    <td className="px-4 py-3 text-right font-semibold text-zinc-900">₹{p.current_price_inr}</td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          belowGuardrail
                            ? 'bg-rose-50 text-rose-700'
                            : p.gross_margin_pct >= 35
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-zinc-100 text-zinc-700'
                        }`}
                      >
                        {p.gross_margin_pct.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-zinc-500">
                      {p.min_margin_pct}% (₹{Math.ceil(p.min_allowed_price_inr)})
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className={p.stock_units < 60 ? 'font-medium text-amber-600' : 'text-zinc-700'}>
                        {p.stock_units}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-zinc-600">{p.units_sold_3m}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => handleViewDetail(p.sku)}
                          title="View Details"
                          className="rounded p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openEdit(p)}
                          title="Edit"
                          className="rounded p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(p.sku)}
                          title="Delete"
                          className="rounded p-1.5 text-zinc-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-[#E6E4DD] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-zinc-900">
                {editingSku ? `Edit Product (${editingSku})` : 'Add New Product'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-zinc-400 hover:text-zinc-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            {error && <div className="mb-3 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">{error}</div>}
            <form onSubmit={handleSave} className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-zinc-600">SKU</label>
                <input
                  required
                  disabled={!!editingSku}
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm disabled:bg-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600">Category</label>
                <input
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-zinc-600">Product Name</label>
                <input
                  required
                  value={form.product_name}
                  onChange={(e) => setForm({ ...form, product_name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600">Pack Size</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={form.pack_size}
                  onChange={(e) => setForm({ ...form, pack_size: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600">Unit (g, kg, ml, l)</label>
                <input
                  required
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600">Cost Price (₹)</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={form.cost_inr}
                  onChange={(e) => setForm({ ...form, cost_inr: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600">Selling Price (₹)</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={form.current_price_inr}
                  onChange={(e) => setForm({ ...form, current_price_inr: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600">Stock Units</label>
                <input
                  type="number"
                  required
                  value={form.stock_units}
                  onChange={(e) => setForm({ ...form, stock_units: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600">Min Gross Margin (%)</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={form.min_margin_pct}
                  onChange={(e) => setForm({ ...form, min_margin_pct: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="col-span-2 mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-[#E6E4DD] bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs font-medium text-emerald-700">{detailData.product.sku}</span>
                <h3 className="text-lg font-semibold text-zinc-900">{detailData.product.product_name}</h3>
                <p className="text-xs text-zinc-500">
                  {detailData.product.category} · {detailData.product.pack_size}
                  {detailData.product.unit} · Stock: {detailData.product.stock_units} units
                </p>
              </div>
              <button onClick={() => setDetailData(null)} className="text-zinc-400 hover:text-zinc-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 tabular-nums">
              <div className="rounded-lg bg-[#FAF9F6] p-3 border border-[#E6E4DD]">
                <div className="text-xs text-zinc-500">Current Price</div>
                <div className="text-base font-semibold text-zinc-900">₹{detailData.product.current_price_inr}</div>
              </div>
              <div className="rounded-lg bg-emerald-50 p-3 border border-emerald-200">
                <div className="text-xs text-emerald-700">Recommended</div>
                <div className="text-base font-semibold text-emerald-700">
                  ₹{detailData.recommendation.recommended_price_inr} ({detailData.recommendation.action})
                </div>
              </div>
              <div className="rounded-lg bg-[#FAF9F6] p-3 border border-[#E6E4DD]">
                <div className="text-xs text-zinc-500">Min Margin Guardrail</div>
                <div className="text-base font-semibold text-zinc-900">
                  {detailData.product.min_margin_pct}% (₹{detailData.recommendation.min_allowed_price_inr})
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-[#E6E4DD] p-3 text-xs text-zinc-700">
              <span className="font-semibold text-zinc-900">Recommendation Reason: </span>
              {detailData.recommendation.reason}
            </div>

            <div className="mt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">3-Month Sales History</h4>
              <div className="mt-2 grid grid-cols-3 gap-2 tabular-nums">
                {detailData.sales_history.map((s: any) => (
                  <div key={s.month} className="rounded-lg border border-[#E6E4DD] p-2.5 text-center">
                    <div className="text-xs text-zinc-500">{s.month}</div>
                    <div className="text-sm font-semibold text-zinc-900">{s.units_sold} units</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => {
                  const sku = detailData.product.sku;
                  setDetailData(null);
                  onSimulate(sku);
                }}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Open in What-If Simulator
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
