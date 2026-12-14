import { Layers, Search } from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SentimentLabelText } from '../components/StatusLabels';
import { apiService } from '../services/api';
import type { AspectSentimentResult, DashboardResponse, ProductSummary, StoredReviewRecord } from '../types';

interface AspectAnalysisPageProps {
  dashboard: DashboardResponse | null;
  reviews: StoredReviewRecord[];
  products: ProductSummary[];
  selectedProduct: string;
  onSelectProduct: (id: string) => void;
}

const ASPECT_OPTIONS = [
  'all',
  'Camera',
  'Battery',
  'Display',
  'Price',
  'Performance',
  'Product Quality',
  'Delivery',
  'Customer Service',
];

export function AspectAnalysisPage({
  dashboard,
  reviews,
  products,
  selectedProduct,
  onSelectProduct,
}: AspectAnalysisPageProps) {
  const [testText, setTestText] = useState(
    'The camera is excellent, but the battery drains quickly and customer service was slow.'
  );
  const [testAspects, setTestAspects] = useState<AspectSentimentResult[] | null>(null);
  const [testLoading, setTestLoading] = useState(false);

  const [aspectFilter, setAspectFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  async function runAbsaTest() {
    if (!testText.trim()) return;
    setTestLoading(true);
    try {
      const res = await apiService.analyzeAspectsOnly(testText);
      setTestAspects(res.aspects);
    } finally {
      setTestLoading(false);
    }
  }

  const filteredReviews = reviews.filter((r) => {
    if (aspectFilter !== 'all' && !r.aspects.some((a) => a.aspect === aspectFilter)) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return r.review_text.toLowerCase().includes(q) || r.product_name.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Live ABSA Tester */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">Live Aspect-Based Sentiment Extractor</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Segments multi-clause reviews along contrast markers (but, however, although) and scores each product aspect independently via POST /api/aspect-analysis
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
            placeholder="e.g., The camera is excellent, but the battery drains quickly."
            className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="button"
            onClick={runAbsaTest}
            disabled={testLoading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0"
          >
            <Layers className="h-4 w-4" />
            <span>{testLoading ? 'Extracting...' : 'Extract Aspects'}</span>
          </button>
        </div>

        {testAspects && (
          <div className="pt-2">
            {testAspects.length === 0 ? (
              <p className="text-sm text-slate-500">No tracked product aspects matched in that sentence.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {testAspects.map((asp, i) => (
                  <div key={i} className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#0B192C]">{asp.aspect}</span>
                      <SentimentLabelText sentiment={asp.sentiment} confidence={asp.confidence} />
                    </div>
                    <p className="text-xs text-slate-600 italic">"{asp.evidence_clause}"</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Product Aspect Breakdown Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Aspect Sentiment Breakdown Across Corpus</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Aggregated clause-level sentiment across all 8 product dimensions
            </p>
          </div>
          <select
            value={selectedProduct}
            onChange={(e) => onSelectProduct(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
          >
            <option value="all">All Products ({products.length})</option>
            {products.map((p) => (
              <option key={p.product_id} value={p.product_id}>
                {p.product_name}
              </option>
            ))}
          </select>
        </div>

        {dashboard && (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dashboard.aspect_breakdown} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="aspect" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="positive" name="Positive" fill="#16A34A" />
                <Bar dataKey="neutral" name="Neutral" fill="#D97706" />
                <Bar dataKey="negative" name="Negative" fill="#DC2626" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Aspect Filter + Review Evidence Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5">
            {ASPECT_OPTIONS.map((asp) => (
              <button
                key={asp}
                type="button"
                onClick={() => setAspectFilter(asp)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                  aspectFilter === asp
                    ? 'bg-[#0B192C] text-white border-[#0B192C]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {asp === 'all' ? 'All Aspects' : asp}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-64 shrink-0">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search aspect reviews..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
          {filteredReviews.map((rev) => (
            <div key={rev.id} className="p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  <strong className="text-slate-900">{rev.product_name}</strong> · {rev.product_id} · {rev.review_date}
                </span>
                <span className="font-mono tabular-nums">Rating: {rev.rating} / 5</span>
              </div>
              <p className="text-sm text-slate-800">{rev.review_text}</p>
              {rev.aspects.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                  {rev.aspects.map((asp, idx) => (
                    <div key={idx} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{asp.aspect}</span>
                        <SentimentLabelText sentiment={asp.sentiment} confidence={asp.confidence} />
                      </div>
                      <p className="mt-1 text-xs text-slate-600 italic truncate" title={asp.evidence_clause}>
                        "{asp.evidence_clause}"
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">No specific aspect extracted.</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
