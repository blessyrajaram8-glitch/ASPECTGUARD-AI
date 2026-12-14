import { Eye, Info, RefreshCw, Search } from 'lucide-react';
import { useState } from 'react';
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
import { ReviewDetailPanel } from '../components/ReviewDetailPanel';
import { AuthenticityLabelText, SentimentLabelText } from '../components/StatusLabels';
import type { DashboardResponse, PageId, ProductSummary, StoredReviewRecord } from '../types';

interface DashboardPageProps {
  dashboard: DashboardResponse | null;
  products: ProductSummary[];
  reviews: StoredReviewRecord[];
  selectedProduct: string;
  onSelectProduct: (id: string) => void;
  onRefresh: () => void;
  onNavigate: (page: PageId) => void;
  loading: boolean;
}

const SENTIMENT_COLORS: Record<string, string> = {
  Positive: '#16A34A',
  Neutral: '#D97706',
  Negative: '#DC2626',
};

const AUTH_COLORS: Record<string, string> = {
  'Likely genuine': '#1D4ED8',
  'Potentially suspicious': '#DC2626',
};

export function DashboardPage({
  dashboard,
  products,
  reviews,
  selectedProduct,
  onSelectProduct,
  onRefresh,
  onNavigate,
  loading,
}: DashboardPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedReview, setInspectedReview] = useState<StoredReviewRecord | null>(null);

  if (loading && !dashboard) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 bg-slate-100 border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-slate-100 border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!dashboard || dashboard.summary.total_reviews === 0) {
    return (
      <div className="border border-slate-200 rounded-xl bg-white p-12 text-center space-y-4">
        <h2 className="text-xl font-bold text-slate-900">No Review Records in SQLite</h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Upload a product review CSV dataset, enter a single customer review, or load the demonstration dataset to populate analytics.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
          >
            Upload Reviews
          </button>
        </div>
      </div>
    );
  }

  const { summary } = dashboard;
  const filteredReviews = reviews.filter((r) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.review_text.toLowerCase().includes(q) ||
      r.product_name.toLowerCase().includes(q) ||
      r.reviewer_id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Demonstration Data Notice */}
      {summary.has_demo_data && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-950">
          <div className="flex items-center gap-2.5">
            <Info className="h-4 w-4 text-blue-700 shrink-0" />
            <span>
              <strong>Demonstration Dataset Active:</strong> {summary.demo_count} sample reviews from{' '}
              <code className="font-mono">sample_reviews.csv</code> are included alongside{' '}
              {summary.user_uploaded_count} user-submitted reviews. All ML predictions are computed live.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="text-blue-800 font-semibold hover:underline whitespace-nowrap shrink-0 text-left sm:text-right"
          >
            Upload Your CSV &rarr;
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="dash-product-filter" className="text-xs font-semibold text-slate-600">
            Product Scope:
          </label>
          <select
            id="dash-product-filter"
            value={selectedProduct}
            onChange={(e) => onSelectProduct(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">All Products ({products.length})</option>
            {products.map((p) => (
              <option key={p.product_id} value={p.product_id}>
                {p.product_name} ({p.total_reviews})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh Analytics</span>
        </button>
      </div>

      {/* 5 Dashboard KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-5 bg-white border border-slate-200 rounded-xl">
          <p className="text-xs text-slate-500">Total Reviews Analyzed</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#0B192C]">
            {summary.total_reviews}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Avg Rating: {summary.avg_rating} / 5
          </p>
        </div>

        <div className="p-5 bg-white border border-slate-200 rounded-xl">
          <p className="text-xs text-slate-500">Positive Reviews</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {summary.positive_reviews}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {summary.total_reviews ? Math.round((summary.positive_reviews / summary.total_reviews) * 100) : 0}% of total
          </p>
        </div>

        <div className="p-5 bg-white border border-slate-200 rounded-xl">
          <p className="text-xs text-slate-500">Negative Reviews</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-red-700">
            {summary.negative_reviews}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {summary.total_reviews ? Math.round((summary.negative_reviews / summary.total_reviews) * 100) : 0}% of total
          </p>
        </div>

        <div className="p-5 bg-white border border-slate-200 rounded-xl">
          <p className="text-xs text-slate-500">Neutral Reviews</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-amber-700">
            {summary.neutral_reviews}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {summary.total_reviews ? Math.round((summary.neutral_reviews / summary.total_reviews) * 100) : 0}% of total
          </p>
        </div>

        <div className="p-5 bg-[#0B192C] text-white rounded-xl">
          <p className="text-xs text-slate-300">Suspicious Reviews Flagged</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
            {summary.suspicious_reviews}
          </p>
          <p className="mt-1 text-xs text-blue-200 font-mono tabular-nums">
            {summary.total_reviews ? Math.round((summary.suspicious_reviews / summary.total_reviews) * 100) : 0}% potentially suspicious
          </p>
        </div>
      </div>

      {/* Charts Row 1: Sentiment Distribution & Aspect Sentiment */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-bold text-slate-900">Overall Sentiment Distribution</h3>
          <p className="text-xs text-slate-500 mt-0.5">Positive, Neutral, and Negative breakdown</p>
          <div className="h-64 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dashboard.sentiment_distribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={88}
                  paddingAngle={2}
                >
                  {dashboard.sentiment_distribution.map((entry) => (
                    <Cell key={entry.name} fill={SENTIMENT_COLORS[entry.name] || '#1D4ED8'} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-bold text-slate-900">Aspect-Wise Sentiment Chart</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Positive, Neutral, and Negative mentions across all 8 product aspects
          </p>
          <div className="h-64 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dashboard.aspect_breakdown} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="aspect" tick={{ fontSize: 11, fill: '#475569' }} interval={0} angle={-15} textAnchor="end" height={50} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="positive" name="Positive" stackId="a" fill="#16A34A" />
                <Bar dataKey="neutral" name="Neutral" stackId="a" fill="#D97706" />
                <Bar dataKey="negative" name="Negative" stackId="a" fill="#DC2626" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Fake vs Genuine & Star Rating Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-bold text-slate-900">Genuine vs Potentially Suspicious</h3>
          <p className="text-xs text-slate-500 mt-0.5">Authenticity risk distribution</p>
          <div className="h-60 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dashboard.authenticity_distribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={82}
                >
                  {dashboard.authenticity_distribution.map((entry) => (
                    <Cell key={entry.name} fill={AUTH_COLORS[entry.name] || '#1D4ED8'} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-bold text-slate-900">Product Rating Analysis</h3>
          <p className="text-xs text-slate-500 mt-0.5">Star rating distribution split by authenticity classification</p>
          <div className="h-60 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dashboard.rating_distribution} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="rating" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="genuine" name="Likely Genuine" fill="#1D4ED8" />
                <Bar dataKey="suspicious" name="Potentially Suspicious" fill="#DC2626" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Most Appreciated vs Most Criticized Aspects */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-bold text-slate-900">Most Appreciated Aspects</h3>
          <p className="text-xs text-slate-500 mt-0.5">Ranked by positive customer mentions</p>
          <div className="mt-4 divide-y divide-slate-200">
            {dashboard.most_appreciated_aspects.length === 0 ? (
              <p className="text-sm text-slate-500 py-3">No aspects detected yet.</p>
            ) : (
              dashboard.most_appreciated_aspects.map((item) => (
                <div key={item.aspect} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{item.aspect}</p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {item.positive} positive · {item.total} total mentions
                    </p>
                  </div>
                  <span className="text-sm font-bold font-mono tabular-nums text-emerald-700">
                    {item.approval_rate}% positive
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-bold text-slate-900">Most Criticized Aspects</h3>
          <p className="text-xs text-slate-500 mt-0.5">Ranked by negative customer mentions</p>
          <div className="mt-4 divide-y divide-slate-200">
            {dashboard.most_criticized_aspects.length === 0 ? (
              <p className="text-sm text-slate-500 py-3">No aspects detected yet.</p>
            ) : (
              dashboard.most_criticized_aspects.map((item) => (
                <div key={item.aspect} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{item.aspect}</p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {item.negative} negative · {item.total} total mentions
                    </p>
                  </div>
                  <span className="text-sm font-bold font-mono tabular-nums text-red-700">
                    {item.total ? Math.round((item.negative / item.total) * 100) : 0}% negative
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Analyzed Reviews Table with Explanation Inspector */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Analyzed Review Records &amp; Explanations</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Click Inspect on any row to view extracted aspects, clauses, and prediction reasoning
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search review text or product..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <th className="py-3 px-4 font-semibold">Product</th>
                <th className="py-3 px-4 font-semibold">Review Excerpt</th>
                <th className="py-3 px-4 font-semibold text-right">Rating</th>
                <th className="py-3 px-4 font-semibold">Sentiment</th>
                <th className="py-3 px-4 font-semibold">Detected Aspects</th>
                <th className="py-3 px-4 font-semibold">Authenticity</th>
                <th className="py-3 px-4 font-semibold text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredReviews.slice(0, 20).map((rev) => (
                <tr key={rev.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 align-top">
                    <p className="font-semibold text-slate-900 whitespace-nowrap">{rev.product_name}</p>
                    <p className="text-xs text-slate-500 font-mono">{rev.product_id}</p>
                  </td>
                  <td className="py-3 px-4 align-top max-w-xs">
                    <p className="text-slate-700 line-clamp-2">{rev.review_text}</p>
                  </td>
                  <td className="py-3 px-4 align-top text-right font-mono tabular-nums font-semibold text-slate-900">
                    {rev.rating.toFixed(1)}
                  </td>
                  <td className="py-3 px-4 align-top">
                    <SentimentLabelText sentiment={rev.sentiment} confidence={rev.sentiment_confidence} />
                  </td>
                  <td className="py-3 px-4 align-top text-xs text-slate-700 max-w-[200px]">
                    {rev.aspects.length === 0
                      ? 'None explicit'
                      : rev.aspects.map((a) => `${a.aspect} (${a.sentiment})`).join(' · ')}
                  </td>
                  <td className="py-3 px-4 align-top">
                    <AuthenticityLabelText prediction={rev.fake_prediction} confidence={rev.fake_confidence} />
                  </td>
                  <td className="py-3 px-4 align-top text-right">
                    <button
                      type="button"
                      onClick={() => setInspectedReview(rev)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-md whitespace-nowrap"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Inspect</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ReviewDetailPanel review={inspectedReview} onClose={() => setInspectedReview(null)} />
    </div>
  );
}
