import { Eye, Search, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { ModelEvaluationCard } from '../components/ModelEvaluationCard';
import { ReviewDetailPanel } from '../components/ReviewDetailPanel';
import { SentimentLabelText } from '../components/StatusLabels';
import { apiService } from '../services/api';
import type { DashboardResponse, SentimentLabel, StoredReviewRecord } from '../types';

interface SentimentAnalysisPageProps {
  reviews: StoredReviewRecord[];
  dashboard: DashboardResponse | null;
}

export function SentimentAnalysisPage({ reviews, dashboard }: SentimentAnalysisPageProps) {
  const [sandboxText, setSandboxText] = useState(
    'The display is crystal clear and performance is snappy, although the charger feels bulky.'
  );
  const [sandboxResult, setSandboxResult] = useState<{
    preprocessing: { cleaned_text: string; tokens: string[]; filtered_tokens: string[]; token_count: number };
    sentiment: SentimentLabel;
    confidence: number;
    probabilities: Record<SentimentLabel, number>;
  } | null>(null);
  const [sandboxLoading, setSandboxLoading] = useState(false);

  const [sentimentFilter, setSentimentFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspected, setInspected] = useState<StoredReviewRecord | null>(null);

  async function runSandbox() {
    if (!sandboxText.trim()) return;
    setSandboxLoading(true);
    try {
      const res = await apiService.analyzeSentimentOnly(sandboxText);
      setSandboxResult(res);
    } finally {
      setSandboxLoading(false);
    }
  }

  const filtered = reviews.filter((r) => {
    if (sentimentFilter !== 'all' && r.sentiment !== sentimentFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return r.review_text.toLowerCase().includes(q) || r.product_name.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Live Sentiment & Preprocessing Sandbox */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">Sentiment Classifier &amp; Preprocessing Sandbox</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Test TF-IDF Logistic Regression + negation-aware tokenization via POST /api/sentiment
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={sandboxText}
            onChange={(e) => setSandboxText(e.target.value)}
            placeholder="Type any customer review sentence..."
            className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="button"
            onClick={runSandbox}
            disabled={sandboxLoading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            <span>{sandboxLoading ? 'Classifying...' : 'Classify Sentiment'}</span>
          </button>
        </div>

        {sandboxResult && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2">
            <div className="md:col-span-5 p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <p className="text-xs text-slate-500">Predicted Class</p>
              <SentimentLabelText sentiment={sandboxResult.sentiment} confidence={sandboxResult.confidence} />
              <div className="pt-2 space-y-1.5 text-xs font-mono tabular-nums">
                {(['Positive', 'Neutral', 'Negative'] as const).map((cls) => (
                  <div key={cls} className="flex items-center justify-between">
                    <span className="text-slate-600">{cls}</span>
                    <span className="font-semibold text-slate-900">
                      {(sandboxResult.probabilities[cls] * 100).toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="md:col-span-7 p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <p className="text-xs font-semibold text-slate-700">NLP Preprocessing Output</p>
              <p className="text-xs text-slate-600">
                <strong className="text-slate-800">Normalized:</strong>{' '}
                <span className="font-mono">{sandboxResult.preprocessing.cleaned_text}</span>
              </p>
              <p className="text-xs text-slate-600">
                <strong className="text-slate-800">Filtered Tokens ({sandboxResult.preprocessing.filtered_tokens.length}):</strong>{' '}
                <span className="font-mono">{sandboxResult.preprocessing.filtered_tokens.join(' · ')}</span>
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Real Held-Out Test Set Metrics */}
      {dashboard?.ml_metrics && (
        <ModelEvaluationCard
          title="Sentiment Model Evaluation (Held-Out Test Split)"
          metrics={dashboard.ml_metrics.sentiment_model}
        />
      )}

      {/* Filterable Sentiment Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 self-start">
            {['all', 'Positive', 'Neutral', 'Negative'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSentimentFilter(s)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  sentimentFilter === s
                    ? 'bg-white text-[#0B192C] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s === 'all' ? 'All Sentiments' : s}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter reviews..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <th className="py-3 px-4 font-semibold">Product</th>
                <th className="py-3 px-4 font-semibold">Original Review</th>
                <th className="py-3 px-4 font-semibold">Cleaned Text</th>
                <th className="py-3 px-4 font-semibold text-right">Rating</th>
                <th className="py-3 px-4 font-semibold">Predicted Sentiment</th>
                <th className="py-3 px-4 font-semibold text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((rev) => (
                <tr key={rev.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">{rev.product_name}</td>
                  <td className="py-3 px-4 text-slate-700 max-w-xs">
                    <p className="line-clamp-2">{rev.review_text}</p>
                  </td>
                  <td className="py-3 px-4 text-xs font-mono text-slate-500 max-w-[200px]">
                    <p className="line-clamp-2">{rev.cleaned_text}</p>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">{rev.rating}</td>
                  <td className="py-3 px-4">
                    <SentimentLabelText sentiment={rev.sentiment} confidence={rev.sentiment_confidence} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setInspected(rev)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-md"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Explain</span>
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
