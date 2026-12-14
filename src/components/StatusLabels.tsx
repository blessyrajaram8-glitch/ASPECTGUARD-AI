import { AlertTriangle, CheckCircle2, MinusCircle, ShieldCheck, ShieldAlert } from 'lucide-react';
import type { AuthenticityLabel, SentimentLabel } from '../types';

export function SentimentLabelText({
  sentiment,
  confidence,
}: {
  sentiment: SentimentLabel;
  confidence?: number;
}) {
  const config =
    sentiment === 'Positive'
      ? { color: 'text-emerald-700', Icon: CheckCircle2 }
      : sentiment === 'Negative'
      ? { color: 'text-red-700', Icon: AlertTriangle }
      : { color: 'text-amber-700', Icon: MinusCircle };

  const { color, Icon } = config;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${color} whitespace-nowrap`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{sentiment}</span>
      {confidence !== undefined && (
        <span className="font-mono tabular-nums text-slate-500 font-normal">
          ({Math.round(confidence * 100)}%)
        </span>
      )}
    </span>
  );
}

export function AuthenticityLabelText({
  prediction,
  confidence,
}: {
  prediction: AuthenticityLabel;
  confidence?: number;
}) {
  const isSuspicious = prediction === 'Potentially suspicious';
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
        isSuspicious ? 'text-red-700' : 'text-emerald-700'
      }`}
    >
      {isSuspicious ? (
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
      )}
      <span>{prediction}</span>
      {confidence !== undefined && (
        <span className="font-mono tabular-nums text-slate-500 font-normal">
          ({Math.round(confidence * 100)}%)
        </span>
      )}
    </span>
  );
}
