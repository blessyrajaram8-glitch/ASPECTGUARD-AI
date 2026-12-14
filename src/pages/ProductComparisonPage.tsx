import { Cpu } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiService } from '../services/api';
import type { ComparisonResponse, ProductSummary } from '../types';

interface ProductComparisonPageProps {
  products: ProductSummary[];
}

function getProductThumbnail(category: string, name: string): string {
  const key = `${category} ${name}`.toLowerCase();
  if (key.includes('phone') || key.includes('smartphone') || key.includes('watch')) {
    return '/src/assets/images/product_phone_flagship_1797240357161.jpg';
  }
  if (key.includes('audio') || key.includes('headphone') || key.includes('anc') || key.includes('ear')) {
    return '/src/assets/images/product_audio_headset_1797240356865.jpg';
  }
  return '/src/assets/images/product_laptop_pro_1797240358742.jpg';
}

export function ProductComparisonPage({ products }: ProductComparisonPageProps) {
  const [productAId, setProductAId] = useState(products[0]?.product_id ?? '');
  const [productBId, setProductBId] = useState(products[1]?.product_id ?? products[0]?.product_id ?? '');
  const [comparison, setComparison] = useState<ComparisonResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (products.length > 0 && !productAId) {
      setProductAId(products[0].product_id);
      setProductBId(products[1]?.product_id ?? products[0].product_id);
    }
  }, [products, productAId]);

  useEffect(() => {
    if (!productAId || !productBId) return;
    let active = true;
    setLoading(true);
    apiService
      .compareProducts(productAId, productBId)
      .then((res) => {
        if (active) setComparison(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productAId, productBId]);

  if (products.length < 2) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <h3 className="text-lg font-bold text-slate-900">At Least Two Products Required</h3>
        <p className="text-sm text-slate-600">
          Upload reviews covering two or more distinct products to unlock side-by-side aspect comparison.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Product Selectors */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-xs font-semibold text-blue-700 mb-1.5">Product A (Baseline)</label>
          <select
            value={productAId}
            onChange={(e) => setProductAId(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm font-medium border border-slate-200 rounded-lg bg-white text-slate-900"
          >
            {products.map((p) => (
              <option key={p.product_id} value={p.product_id}>
                {p.product_name} ({p.total_reviews} reviews)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">Product B (Challenger)</label>
          <select
            value={productBId}
            onChange={(e) => setProductBId(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm font-medium border border-slate-200 rounded-lg bg-white text-slate-900"
          >
            {products.map((p) => (
              <option key={p.product_id} value={p.product_id}>
                {p.product_name} ({p.total_reviews} reviews)
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && !comparison && (
        <div className="h-64 bg-slate-100 rounded-xl border border-slate-200 animate-pulse" />
      )}

      {comparison && (
        <>
          {/* Product Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              { label: 'Product A', prod: comparison.product_a, accent: 'text-blue-700' },
              { label: 'Product B', prod: comparison.product_b, accent: 'text-[#0B192C]' },
            ].map(({ label, prod, accent }) => (
              <div key={label} className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row gap-5">
                <div className="w-full sm:w-36 h-28 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0 flex items-center justify-center">
                  <img
                    src={getProductThumbnail(prod.category, prod.product_name)}
                    alt={prod.product_name}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="w-full h-full object-cover"
                  />
                  <Cpu className="h-6 w-6 text-slate-400 hidden" />
                </div>

                <div className="flex-1 space-y-3">
                  <div>
                    <p className={`text-xs font-semibold ${accent}`}>
                      {label} · {prod.category}
                    </p>
                    <h3 className="text-lg font-bold text-slate-900">{prod.product_name}</h3>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-1">
                    <div>
                      <p className="text-xs text-slate-500">Positive</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-emerald-700">
                        {prod.overall_positive_pct}%
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Avg Rating</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-slate-900">
                        {prod.avg_rating}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Suspicious</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-red-700">
                        {prod.suspicious_pct}%
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Radar & Bar Comparison Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-base font-bold text-slate-900">Aspect Sentiment Radar</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Aspect approval scores (0–100 scale based on extracted clause sentiment)
              </p>
              <div className="h-72 mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={comparison.aspect_comparison}>
                    <PolarGrid stroke="#CBD5E1" />
                    <PolarAngleAxis dataKey="aspect" tick={{ fontSize: 11, fill: '#334155' }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                    <Radar
                      name={comparison.product_a.product_name}
                      dataKey="productA_score"
                      stroke="#1D4ED8"
                      fill="#1D4ED8"
                      fillOpacity={0.22}
                    />
                    <Radar
                      name={comparison.product_b.product_name}
                      dataKey="productB_score"
                      stroke="#0B192C"
                      fill="#0B192C"
                      fillOpacity={0.18}
                    />
                    <Legend />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-base font-bold text-slate-900">Direct Aspect Score Comparison</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Camera, Battery, Display, Product Quality &amp; Performance comparison
              </p>
              <div className="h-72 mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={comparison.aspect_comparison}
                    margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="aspect" tick={{ fontSize: 11, fill: '#475569' }} interval={0} angle={-18} textAnchor="end" height={54} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="productA_score" name={comparison.product_a.product_name} fill="#1D4ED8" />
                    <Bar dataKey="productB_score" name={comparison.product_b.product_name} fill="#0B192C" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Matrix Table */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Detailed Aspect Benchmark Matrix</h3>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                    <th className="py-3 px-4 font-semibold">Aspect</th>
                    <th className="py-3 px-4 font-semibold text-right">{comparison.product_a.product_name} Score</th>
                    <th className="py-3 px-4 font-semibold text-right">Mentions</th>
                    <th className="py-3 px-4 font-semibold text-right">{comparison.product_b.product_name} Score</th>
                    <th className="py-3 px-4 font-semibold text-right">Mentions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {comparison.aspect_comparison.map((row) => (
                    <tr key={row.aspect}>
                      <td className="py-3 px-4 font-semibold text-slate-900">{row.aspect}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-700 font-semibold">
                        {row.productA_mentions > 0 ? `${row.productA_score}%` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                        {row.productA_mentions}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0B192C] font-semibold">
                        {row.productB_mentions > 0 ? `${row.productB_score}%` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                        {row.productB_mentions}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
