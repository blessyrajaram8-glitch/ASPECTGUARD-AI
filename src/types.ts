export type PageId =
  | 'home'
  | 'dashboard'
  | 'upload'
  | 'sentiment'
  | 'aspects'
  | 'fake-detection'
  | 'compare'
  | 'reports';

export type SentimentLabel = 'Positive' | 'Negative' | 'Neutral';
export type AuthenticityLabel = 'Likely genuine' | 'Potentially suspicious';

export interface AspectSentimentResult {
  aspect: string;
  sentiment: SentimentLabel;
  confidence: number;
  evidence_clause: string;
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

export interface AspectBreakdownItem {
  aspect: string;
  positive: number;
  negative: number;
  neutral: number;
  total: number;
  approval_rate: number;
}

export interface DashboardResponse {
  summary: {
    total_reviews: number;
    positive_reviews: number;
    negative_reviews: number;
    neutral_reviews: number;
    suspicious_reviews: number;
    genuine_reviews: number;
    avg_rating: number;
    has_demo_data: boolean;
    demo_count: number;
    user_uploaded_count: number;
  };
  sentiment_distribution: Array<{ name: string; value: number }>;
  authenticity_distribution: Array<{ name: string; value: number }>;
  aspect_breakdown: AspectBreakdownItem[];
  most_appreciated_aspects: AspectBreakdownItem[];
  most_criticized_aspects: AspectBreakdownItem[];
  rating_distribution: Array<{
    rating: string;
    stars: number;
    count: number;
    genuine: number;
    suspicious: number;
  }>;
  datasets: Array<{
    id: number;
    name: string;
    category: string;
    row_count: number;
    skipped_rows: number;
    imputed_fields: number;
    is_demo: number;
    uploaded_at: string;
  }>;
  ml_metrics: MLMetricsReport;
}

export interface ProductSummary {
  product_id: string;
  product_name: string;
  category: string;
  total_reviews: number;
  avg_rating: number;
  positive_count: number;
  negative_count: number;
  neutral_count: number;
  suspicious_count: number;
  genuine_count: number;
  overall_positive_pct: number;
  suspicious_pct: number;
  aspect_stats: Record<
    string,
    { positive: number; negative: number; neutral: number; total: number; score: number }
  >;
}

export interface ComparisonResponse {
  product_a: ProductSummary;
  product_b: ProductSummary;
  aspect_comparison: Array<{
    aspect: string;
    productA_score: number;
    productA_mentions: number;
    productB_score: number;
    productB_mentions: number;
  }>;
}

export interface SingleAnalyzeResponse {
  saved: boolean;
  record?: StoredReviewRecord;
  analysis: {
    preprocessing: {
      original_text: string;
      cleaned_text: string;
      tokens: string[];
      filtered_tokens: string[];
      token_count: number;
      char_count: number;
      is_duplicate: boolean;
      max_similarity: number;
    };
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
  };
}
