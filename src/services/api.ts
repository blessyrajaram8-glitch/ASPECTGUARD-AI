import type {
  AspectSentimentResult,
  AuthenticityLabel,
  ComparisonResponse,
  DashboardResponse,
  MLMetricsReport,
  ProductSummary,
  SentimentLabel,
  SingleAnalyzeResponse,
  StoredReviewRecord,
} from '../types';

const API_BASE = '/api';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${url}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export const apiService = {
  getDashboard(productId?: string): Promise<DashboardResponse> {
    const query = productId && productId !== 'all' ? `?product_id=${encodeURIComponent(productId)}` : '';
    return requestJson<DashboardResponse>(`/dashboard${query}`);
  },

  getReviews(filters?: {
    search?: string;
    product_id?: string;
    sentiment?: string;
    authenticity?: string;
    aspect?: string;
  }): Promise<{ count: number; reviews: StoredReviewRecord[] }> {
    const params = new URLSearchParams();
    if (filters?.search) params.set('search', filters.search);
    if (filters?.product_id && filters.product_id !== 'all') params.set('product_id', filters.product_id);
    if (filters?.sentiment && filters.sentiment !== 'all') params.set('sentiment', filters.sentiment);
    if (filters?.authenticity && filters.authenticity !== 'all') params.set('authenticity', filters.authenticity);
    if (filters?.aspect && filters.aspect !== 'all') params.set('aspect', filters.aspect);
    const qs = params.toString();
    return requestJson(`/reviews${qs ? `?${qs}` : ''}`);
  },

  getProducts(): Promise<{ products: ProductSummary[] }> {
    return requestJson('/products');
  },

  uploadCsv(payload: {
    csv_content: string;
    dataset_name: string;
    category: string;
    replace_demo: boolean;
  }): Promise<{
    message: string;
    dataset_id: number;
    dataset_name: string;
    total_raw_rows: number;
    analyzed_count: number;
    skipped_empty_rows: number;
    missing_values_imputed: number;
    warnings: string[];
    reviews: StoredReviewRecord[];
  }> {
    return requestJson('/upload', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  analyzeSingle(payload: {
    product_name: string;
    product_id?: string;
    category: string;
    rating: number;
    reviewer_id: string;
    review_text: string;
    save: boolean;
  }): Promise<SingleAnalyzeResponse> {
    return requestJson('/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  analyzeSentimentOnly(review_text: string): Promise<{
    preprocessing: {
      cleaned_text: string;
      tokens: string[];
      filtered_tokens: string[];
      token_count: number;
    };
    sentiment: SentimentLabel;
    confidence: number;
    probabilities: Record<SentimentLabel, number>;
  }> {
    return requestJson('/sentiment', {
      method: 'POST',
      body: JSON.stringify({ review_text }),
    });
  },

  analyzeAspectsOnly(review_text: string): Promise<{
    review_text: string;
    aspects: AspectSentimentResult[];
  }> {
    return requestJson('/aspect-analysis', {
      method: 'POST',
      body: JSON.stringify({ review_text }),
    });
  },

  detectFakeOnly(payload: {
    review_text: string;
    rating: number;
    reviewer_burst: number;
  }): Promise<{
    review_text: string;
    rating: number;
    predicted_sentiment: SentimentLabel;
    is_duplicate: boolean;
    max_similarity: number;
    prediction: AuthenticityLabel;
    suspicious_probability: number;
    confidence: number;
    signals: string[];
  }> {
    return requestJson('/fake-review-detection', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  compareProducts(product_a_id: string, product_b_id: string): Promise<ComparisonResponse> {
    return requestJson('/compare', {
      method: 'POST',
      body: JSON.stringify({ product_a_id, product_b_id }),
    });
  },

  getReportJson(productId?: string): Promise<{
    generated_at: string;
    summary: DashboardResponse['summary'];
    aspect_breakdown: DashboardResponse['aspect_breakdown'];
    ml_metrics: MLMetricsReport;
    reviews: StoredReviewRecord[];
    recent_exports: Array<{
      id: number;
      title: string;
      format: string;
      total_reviews: number;
      created_at: string;
    }>;
  }> {
    const query = productId && productId !== 'all' ? `?format=json&product_id=${encodeURIComponent(productId)}` : '?format=json';
    return requestJson(`/report${query}`);
  },

  getCsvDownloadUrl(productId?: string): string {
    const query = productId && productId !== 'all' ? `&product_id=${encodeURIComponent(productId)}` : '';
    return `${API_BASE}/report?format=csv${query}`;
  },

  loadDemoDataset(): Promise<{ message: string; count: number }> {
    return requestJson('/demo/load', { method: 'POST' });
  },

  resetReviews(): Promise<{ message: string }> {
    return requestJson('/reviews/reset', { method: 'DELETE' });
  },
};
