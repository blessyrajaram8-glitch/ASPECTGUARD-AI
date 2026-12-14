export type SentimentLabel = 'Positive' | 'Negative' | 'Neutral';
export type AuthenticityLabel = 'Likely genuine' | 'Potentially suspicious';

export const PRODUCT_ASPECTS = [
  'Camera',
  'Battery',
  'Display',
  'Price',
  'Performance',
  'Product Quality',
  'Delivery',
  'Customer Service',
] as const;

export type ProductAspect = (typeof PRODUCT_ASPECTS)[number];

export interface AspectSentimentResult {
  aspect: ProductAspect;
  sentiment: SentimentLabel;
  confidence: number;
  evidence_clause: string;
}

export interface PreprocessingSummary {
  original_text: string;
  cleaned_text: string;
  tokens: string[];
  filtered_tokens: string[];
  token_count: number;
  char_count: number;
  is_duplicate: boolean;
  max_similarity: number;
}

export interface ReviewAnalysisOutput {
  preprocessing: PreprocessingSummary;
  sentiment: SentimentLabel;
  sentiment_confidence: number;
  sentiment_probabilities: Record<SentimentLabel, number>;
  aspects: AspectSentimentResult[];
  fake_prediction: AuthenticityLabel;
  suspicious_probability: number;
  fake_confidence: number;
  fake_signals: string[];
  explanation: string;
  model_mode: string;
}

export interface StoredReviewRecord {
  id: number;
  dataset_id: number | null;
  product_id: string;
  product_name: string;
  category: string;
  reviewer_id: string;
  review_date: string;
  rating: number;
  review_text: string;
  cleaned_text: string;
  sentiment: SentimentLabel;
  sentiment_confidence: number;
  aspects: AspectSentimentResult[];
  fake_prediction: AuthenticityLabel;
  fake_confidence: number;
  suspicious_probability: number;
  fake_signals: string[];
  explanation: string;
  is_duplicate: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface ClassificationMetrics {
  model_name: string;
  split_info: {
    total_samples: number;
    train_samples: number;
    validation_samples: number;
    test_samples: number;
  };
  accuracy: number;
  precision_macro: number;
  recall_macro: number;
  f1_macro: number;
  labels: string[];
  confusion_matrix: number[][];
  evaluated_at: string;
}

export interface MLMetricsReport {
  sentiment_model: ClassificationMetrics;
  fake_review_model: ClassificationMetrics;
  absa_note: string;
}
