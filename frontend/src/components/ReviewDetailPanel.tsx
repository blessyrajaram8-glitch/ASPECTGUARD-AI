import { X } from 'lucide-react';
import type { StoredReviewRecord } from '../types';
import { AuthenticityLabelText, SentimentLabelText } from './StatusLabels';

interface ReviewDetailPanelProps {
  review: StoredReviewRecord | null;
  onClose: () => void;
}

export function ReviewDetailPanel({ review, onClose }: ReviewDetailPanelProps) {
  if (!review) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40" role="dialog" aria-modal="true">
      <div className="w-full max-w-xl bg-white h-full overflow-y-auto border-l border-slate-200 p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              {review.product_id} · {review.review_date} · Reviewer {review.reviewer_id}
            </p>
            <h3 className="mt-1 text-lg font-bold text-slate-900">{review.product_name}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close review explanation"
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-slate-500">Original Customer Review</h4>
          <p className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 leading-relaxed">
            "{review.review_text}"
          </p>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
            <span>Rating: <strong className="font-mono tabular-nums text-slate-900">{review.rating} / 5</strong></span>
            <span aria-hidden="true">·</span>
            <span>Category: <strong className="text-slate-900">{review.category}</strong></span>
            {review.is_duplicate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-red-700 font-medium">Duplicate / Near-Duplicate Text Flagged</span>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
          <div className="p-4 border border-slate-200 rounded-lg">
            <p className="text-xs text-slate-500 mb-1.5">Predicted Overall Sentiment</p>
            <SentimentLabelText sentiment={review.sentiment} confidence={review.sentiment_confidence} />
          </div>
          <div className="p-4 border border-slate-200 rounded-lg">
            <p className="text-xs text-slate-500 mb-1.5">Authenticity Screening</p>
            <AuthenticityLabelText prediction={review.fake_prediction} confidence={review.fake_confidence} />
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-200">
          <h4 className="text-sm font-semibold text-slate-900">Detected Product Aspects &amp; Sentiment</h4>
          {review.aspects.length === 0 ? (
            <p className="text-sm text-slate-500">
              No explicit product aspect (Camera, Battery, Display, Price, Performance, Quality, Delivery, Customer Service) was detected in this review.
            </p>
          ) : (
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
              {review.aspects.map((asp, idx) => (
                <div key={`${asp.aspect}-${idx}`} className="p-3.5 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{asp.aspect}</span>
                    <SentimentLabelText sentiment={asp.sentiment} confidence={asp.confidence} />
                  </div>
                  <p className="text-xs text-slate-600">
                    Clause evidence: <span className="italic">"{asp.evidence_clause}"</span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2.5 pt-2 border-t border-slate-200">
          <h4 className="text-sm font-semibold text-slate-900">Prediction Explanation &amp; Signals</h4>
          <p className="text-sm text-slate-700 leading-relaxed">{review.explanation}</p>
          <ul className="space-y-1.5 pt-1">
            {review.fake_signals.map((sig, i) => (
              <li key={i} className="text-xs text-slate-600 flex items-start gap-2">
                <span className="text-slate-400 font-mono">-</span>
                <span>{sig}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500 pt-2">
            Note: Authenticity outputs indicate statistical risk signals only and do not serve as verified proof of fraud.
          </p>
        </div>
      </div>
    </div>
  );
}
