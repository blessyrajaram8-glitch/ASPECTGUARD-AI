import { Eye, Info, Search, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { ModelEvaluationCard } from '../components/ModelEvaluationCard';
import { ReviewDetailPanel } from '../components/ReviewDetailPanel';
import { AuthenticityLabelText, SentimentLabelText } from '../components/StatusLabels';
import { apiService } from '../services/api';
import type { AuthenticityLabel, DashboardResponse, SentimentLabel, StoredReviewRecord } from '../types';

interface FakeReviewDetectionPageProps {
  reviews: StoredReviewRecord[];
  dashboard: DashboardResponse | null;
}

export function FakeReviewDetectionPage({ reviews, dashboard }: FakeReviewDetectionPageProps) {
  const [testText, setTestText] = useState(
    'BEST PHONE EVER BUY NOW 100% AMAZING MUST BUY FIVE STARS PERFECT EVERYTHING!!!'
  );
  const [testRating, setTestRating] = useState(5);
  const [testBurst, setTestBurst] = useState(3);
  const [testResult, setTestResult] = useState<{
    predicted_sentiment: SentimentLabel;
    is_duplicate: boolean;
    max_similarity: number;
    prediction: AuthenticityLabel;
    suspicious_probability: number;
    confidence: number;
    signals: string[];
  } | null>(null);
  const [loading, setLoading] = useState(false);

  const [authFilter, setAuthFilter] = useState<'all' | 'Potentially suspicious' | 'Likely genuine'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspected, setInspected] = useState<StoredReviewRecord | null>(null);

  async function runCheck() {
    if (!testText.trim()) return;
    setLoading(true);
    try {
      const res = await apiService.detectFakeOnly({
        review_text: testText,
        rating: testRating,
        reviewer_burst: testBurst,
      });
      setTestResult(res);
    } finally {
      setLoading(false);
    }
  }

  const filtered = reviews.filter((r) => {
    if (authFilter !== 'all' && r.fake_prediction !== authFilter) return false;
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
      {/* Responsible ML Disclaimer */}
      <div className="flex items-start gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700">
        <Info className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Probabilistic Authenticity Screening:</strong> Machine learning predictions classify reviews as{' '}
          <strong>Likely genuine</strong> or <strong>Potentially suspicious</strong> based on statistical anomalies
          (duplicate text similarity, rating-sentiment contradiction, promotional template phrasing, capitalization/punctuation density, and reviewer burst counts). Flags assist human moderation and do not constitute verified proof of fraud.
        </p>
      </div>

      {/* Live Fake Review Screening Sandbox */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">Fake &amp; Suspicious Review Detector</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Test any review + star rating + reviewer activity frequency against the trained classifier via POST /api/fake-review-detection
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Review Text</label>
            <textarea
              rows={3}
              value={testText}
              onChange={(e) => setTestText(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="lg:col-span-3 grid grid-cols-2 lg:grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Star Rating</label>
              <select
                value={testRating}
                onChange={(e) => setTestRating(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white font-mono"
              >
                {[5, 4, 3, 2, 1].map((s) => (
                  <option key={s} value={s}>
                    {s} Star{s > 1 ? 's' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reviewer Burst Count</label>
              <input
                type="number"
                min={1}
                max={20}
                value={testBurst}
                onChange={(e) => setTestBurst(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="lg:col-span-2 flex items-end">
            <button
              type="button"
              onClick={runCheck}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0B192C] hover:bg-blue-800 rounded-lg whitespace-nowrap"
            >
              <ShieldAlert className="h-4 w-4" />
              <span>{loading ? 'Scoring...' : 'Run Check'}</span>
            </button>
          </div>
        </div>

        {testResult && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2">
            <div className="md:col-span-4 p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <p className="text-xs text-slate-500">Authenticity Classification</p>
              <AuthenticityLabelText prediction={testResult.prediction} confidence={testResult.confidence} />
              <p className="text-xs text-slate-600 font-mono tabular-nums pt-1">
                Suspicious Risk Score: {(testResult.suspicious_probability * 100).toFixed(1)}%
              </p>
              <p className="text-xs text-slate-600 font-mono tabular-nums">
                Max Corpus Similarity: {(testResult.max_similarity * 100).toFixed(0)}%
              </p>
            </div>
            <div className="md:col-span-8 p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <p className="text-xs font-semibold text-slate-700">Detected Feature Signals</p>
              <ul className="space-y-1 text-xs text-slate-700">
                {testResult.signals.map((sig, idx) => (
                  <li key={idx}>- {sig}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Real Fake Classifier Evaluation Card */}
      {dashboard?.ml_metrics && (
        <ModelEvaluationCard
          title="Fake Review Classifier Evaluation (Held-Out Test Split)"
          metrics={dashboard.ml_metrics.fake_review_model}
        />
      )}

      {/* Audit Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 self-start">
            {(['all', 'Potentially suspicious', 'Likely genuine'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setAuthFilter(status)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  authFilter === status
                    ? 'bg-white text-[#0B192C] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status === 'all' ? 'All Reviews' : status}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search product, reviewer ID, or text..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <th className="py-3 px-4 font-semibold">Product &amp; Reviewer</th>
                <th className="py-3 px-4 font-semibold">Review Text</th>
                <th className="py-3 px-4 font-semibold text-right">Rating</th>
                <th className="py-3 px-4 font-semibold">Sentiment</th>
                <th className="py-3 px-4 font-semibold">Authenticity</th>
                <th className="py-3 px-4 font-semibold">Primary Signal</th>
                <th className="py-3 px-4 font-semibold text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((rev) => (
                <tr key={rev.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 align-top whitespace-nowrap">
                    <p className="font-semibold text-slate-900">{rev.product_name}</p>
                    <p className="text-xs text-slate-500 font-mono">{rev.reviewer_id}</p>
                  </td>
                  <td className="py-3 px-4 align-top max-w-xs">
                    <p className="text-slate-700 line-clamp-2">{rev.review_text}</p>
                  </td>
                  <td className="py-3 px-4 align-top text-right font-mono tabular-nums font-semibold">
                    {rev.rating}
                  </td>
                  <td className="py-3 px-4 align-top">
                    <SentimentLabelText sentiment={rev.sentiment} />
                  </td>
                  <td className="py-3 px-4 align-top">
                    <AuthenticityLabelText prediction={rev.fake_prediction} confidence={rev.fake_confidence} />
                  </td>
                  <td className="py-3 px-4 align-top text-xs text-slate-600 max-w-[220px]">
                    {rev.fake_signals[0]}
                  </td>
                  <td className="py-3 px-4 align-top text-right">
                    <button
                      type="button"
                      onClick={() => setInspected(rev)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-md"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Details</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ReviewDetailPanel review={inspected} onClose={() => setInspected(null)} />
    </div>
  );
}
