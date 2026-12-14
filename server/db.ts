import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { parseReviewsCsv, type ParsedReviewInput } from './csvParser.ts';
import { mlEngine } from './mlEngine.ts';
import {
  PRODUCT_ASPECTS,
  type AspectSentimentResult,
  type ProductAspect,
  type StoredReviewRecord,
} from './types.ts';

const DB_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DB_DIR, 'reviews.db');

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS datasets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'All Categories',
    row_count INTEGER NOT NULL DEFAULT 0,
    skipped_rows INTEGER NOT NULL DEFAULT 0,
    imputed_fields INTEGER NOT NULL DEFAULT 0,
    is_demo INTEGER NOT NULL DEFAULT 0,
    uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS products (
    product_id TEXT PRIMARY KEY,
    product_name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Electronics',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dataset_id INTEGER REFERENCES datasets(id) ON DELETE SET NULL,
    product_id TEXT NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    product_name TEXT NOT NULL,
    category TEXT NOT NULL,
    reviewer_id TEXT NOT NULL,
    review_date TEXT NOT NULL,
    rating REAL NOT NULL,
    review_text TEXT NOT NULL,
    cleaned_text TEXT NOT NULL,
    sentiment TEXT NOT NULL,
    sentiment_confidence REAL NOT NULL,
    aspects_json TEXT NOT NULL,
    fake_prediction TEXT NOT NULL,
    fake_confidence REAL NOT NULL,
    suspicious_probability REAL NOT NULL,
    fake_signals_json TEXT NOT NULL,
    explanation TEXT NOT NULL,
    is_duplicate INTEGER NOT NULL DEFAULT 0,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS aspect_analyses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    review_id INTEGER NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL,
    aspect TEXT NOT NULL,
    sentiment TEXT NOT NULL,
    confidence REAL NOT NULL,
    evidence_clause TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS analysis_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    format TEXT NOT NULL,
    total_reviews INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

function mapRowToRecord(row: Record<string, unknown>): StoredReviewRecord {
  return {
    id: Number(row.id),
    dataset_id: row.dataset_id === null ? null : Number(row.dataset_id),
    product_id: String(row.product_id),
    product_name: String(row.product_name),
    category: String(row.category),
    reviewer_id: String(row.reviewer_id),
    review_date: String(row.review_date),
    rating: Number(row.rating),
    review_text: String(row.review_text),
    cleaned_text: String(row.cleaned_text),
    sentiment: row.sentiment as StoredReviewRecord['sentiment'],
    sentiment_confidence: Number(row.sentiment_confidence),
    aspects: JSON.parse(String(row.aspects_json || '[]')) as AspectSentimentResult[],
    fake_prediction: row.fake_prediction as StoredReviewRecord['fake_prediction'],
    fake_confidence: Number(row.fake_confidence),
    suspicious_probability: Number(row.suspicious_probability),
    fake_signals: JSON.parse(String(row.fake_signals_json || '[]')) as string[],
    explanation: String(row.explanation),
    is_duplicate: Boolean(row.is_duplicate),
    is_demo: Boolean(row.is_demo),
    created_at: String(row.created_at),
  };
}

export function ingestAndAnalyzeReviews(params: {
  datasetName: string;
  category: string;
  rows: ParsedReviewInput[];
  skippedRows?: number;
  imputedFields?: number;
  isDemo?: boolean;
}): { datasetId: number; inserted: StoredReviewRecord[] } {
  const {
    datasetName,
    category,
    rows,
    skippedRows = 0,
    imputedFields = 0,
    isDemo = false,
  } = params;

  const existingTexts = (
    db.prepare('SELECT cleaned_text FROM reviews').all() as Array<{ cleaned_text: string }>
  ).map((r) => r.cleaned_text);

  // Count reviewer occurrences across both existing DB and current batch
  const reviewerCounts = new Map<string, number>();
  const existingReviewers = db
    .prepare('SELECT reviewer_id, COUNT(*) as cnt FROM reviews GROUP BY reviewer_id')
    .all() as Array<{ reviewer_id: string; cnt: number }>;
  for (const r of existingReviewers) {
    reviewerCounts.set(r.reviewer_id, r.cnt);
  }
  for (const row of rows) {
    if (!row.reviewer_id.startsWith('ANON-')) {
      reviewerCounts.set(row.reviewer_id, (reviewerCounts.get(row.reviewer_id) ?? 0) + 1);
    }
  }

  const insertDataset = db.prepare(
    `INSERT INTO datasets (name, category, row_count, skipped_rows, imputed_fields, is_demo)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const upsertProduct = db.prepare(
    `INSERT INTO products (product_id, product_name, category)
     VALUES (?, ?, ?)
     ON CONFLICT(product_id) DO UPDATE SET product_name = excluded.product_name, category = excluded.category`
  );
  const insertReview = db.prepare(
    `INSERT INTO reviews (
      dataset_id, product_id, product_name, category, reviewer_id, review_date,
      rating, review_text, cleaned_text, sentiment, sentiment_confidence,
      aspects_json, fake_prediction, fake_confidence, suspicious_probability,
      fake_signals_json, explanation, is_duplicate, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertAspect = db.prepare(
    `INSERT INTO aspect_analyses (review_id, product_id, aspect, sentiment, confidence, evidence_clause)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  const insertedIds: number[] = [];

  const transaction = db.transaction(() => {
    const dsResult = insertDataset.run(
      datasetName,
      category,
      rows.length,
      skippedRows,
      imputedFields,
      isDemo ? 1 : 0
    );
    const datasetId = Number(dsResult.lastInsertRowid);

    for (const row of rows) {
      upsertProduct.run(row.product_id, row.product_name, row.category);
      const burst = reviewerCounts.get(row.reviewer_id) ?? 1;
      const analysis = mlEngine.analyzeReview({
        reviewText: row.review_text,
        rating: row.rating,
        reviewerBurst: burst,
        existingCleanedCorpus: existingTexts,
      });

      existingTexts.push(analysis.preprocessing.cleaned_text);

      const revResult = insertReview.run(
        datasetId,
        row.product_id,
        row.product_name,
        row.category,
        row.reviewer_id,
        row.review_date,
        row.rating,
        row.review_text,
        analysis.preprocessing.cleaned_text,
        analysis.sentiment,
        analysis.sentiment_confidence,
        JSON.stringify(analysis.aspects),
        analysis.fake_prediction,
        analysis.fake_confidence,
        analysis.suspicious_probability,
        JSON.stringify(analysis.fake_signals),
        analysis.explanation,
        analysis.preprocessing.is_duplicate ? 1 : 0,
        isDemo ? 1 : 0
      );

      const reviewId = Number(revResult.lastInsertRowid);
      insertedIds.push(reviewId);

      for (const asp of analysis.aspects) {
        insertAspect.run(
          reviewId,
          row.product_id,
          asp.aspect,
          asp.sentiment,
          asp.confidence,
          asp.evidence_clause
        );
      }
    }

    return datasetId;
  });

  const datasetId = transaction();
  const placeholders = insertedIds.map(() => '?').join(',');
  const insertedRows = insertedIds.length
    ? (db
        .prepare(`SELECT * FROM reviews WHERE id IN (${placeholders}) ORDER BY id DESC`)
        .all(...insertedIds) as Array<Record<string, unknown>>)
    : [];

  return {
    datasetId,
    inserted: insertedRows.map(mapRowToRecord),
  };
}

export function loadSampleDemoDataset(replaceExisting = false): {
  datasetId: number;
  count: number;
} {
  if (replaceExisting) {
    db.exec('DELETE FROM aspect_analyses; DELETE FROM reviews; DELETE FROM datasets; DELETE FROM products;');
  }
  const csvPath = path.resolve(process.cwd(), 'data', 'sample_reviews.csv');
  const rawCsv = fs.readFileSync(csvPath, 'utf-8');
  const parsed = parseReviewsCsv(rawCsv, 'Consumer Electronics');
  const res = ingestAndAnalyzeReviews({
    datasetName: 'Sample Demonstration Dataset (sample_reviews.csv)',
    category: 'Consumer Electronics',
    rows: parsed.rows,
    skippedRows: parsed.skipped_empty_rows,
    imputedFields: parsed.missing_values_imputed,
    isDemo: true,
  });
  return { datasetId: res.datasetId, count: res.inserted.length };
}

export function seedDatabaseIfEmpty(): void {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM reviews').get() as { cnt: number };
  if (row.cnt === 0) {
    loadSampleDemoDataset(false);
  }
}

export function queryReviews(filters: {
  search?: string;
  product_id?: string;
  sentiment?: string;
  authenticity?: string;
  aspect?: string;
  limit?: number;
}): StoredReviewRecord[] {
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (filters.product_id && filters.product_id !== 'all') {
    clauses.push('product_id = ?');
    params.push(filters.product_id);
  }
  if (filters.sentiment && filters.sentiment !== 'all') {
    clauses.push('sentiment = ?');
    params.push(filters.sentiment);
  }
  if (filters.authenticity && filters.authenticity !== 'all') {
    clauses.push('fake_prediction = ?');
    params.push(filters.authenticity);
  }
  if (filters.search && filters.search.trim()) {
    clauses.push('(LOWER(review_text) LIKE ? OR LOWER(product_name) LIKE ? OR LOWER(reviewer_id) LIKE ?)');
    const q = `%${filters.search.trim().toLowerCase()}%`;
    params.push(q, q, q);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const limitSql = filters.limit ? `LIMIT ${Math.max(1, Math.min(500, filters.limit))}` : '';
  const rows = db
    .prepare(`SELECT * FROM reviews ${where} ORDER BY id DESC ${limitSql}`)
    .all(...params) as Array<Record<string, unknown>>;

  let mapped = rows.map(mapRowToRecord);
  if (filters.aspect && filters.aspect !== 'all') {
    mapped = mapped.filter((r) => r.aspects.some((a) => a.aspect === filters.aspect));
  }
  return mapped;
}

export function getProductsSummary() {
  const products = db.prepare('SELECT * FROM products ORDER BY product_name ASC').all() as Array<{
    product_id: string;
    product_name: string;
    category: string;
  }>;

  return products.map((p) => {
    const reviews = queryReviews({ product_id: p.product_id });
    const total = reviews.length;
    const avgRating = total
      ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / total).toFixed(2))
      : 0;
    const positiveCount = reviews.filter((r) => r.sentiment === 'Positive').length;
    const negativeCount = reviews.filter((r) => r.sentiment === 'Negative').length;
    const neutralCount = reviews.filter((r) => r.sentiment === 'Neutral').length;
    const suspiciousCount = reviews.filter((r) => r.fake_prediction === 'Potentially suspicious').length;

    const aspectStats: Record<
      ProductAspect,
      { positive: number; negative: number; neutral: number; total: number; score: number }
    > = {} as Record<
      ProductAspect,
      { positive: number; negative: number; neutral: number; total: number; score: number }
    >;

    for (const aspect of PRODUCT_ASPECTS) {
      aspectStats[aspect] = { positive: 0, negative: 0, neutral: 0, total: 0, score: 0 };
    }

    for (const rev of reviews) {
      for (const asp of rev.aspects) {
        const entry = aspectStats[asp.aspect];
        if (!entry) continue;
        entry.total += 1;
        if (asp.sentiment === 'Positive') entry.positive += 1;
        else if (asp.sentiment === 'Negative') entry.negative += 1;
        else entry.neutral += 1;
      }
    }

    for (const aspect of PRODUCT_ASPECTS) {
      const e = aspectStats[aspect];
      e.score = e.total > 0 ? Math.round(((e.positive + e.neutral * 0.5) / e.total) * 100) : 0;
    }

    return {
      ...p,
      total_reviews: total,
      avg_rating: avgRating,
      positive_count: positiveCount,
      negative_count: negativeCount,
      neutral_count: neutralCount,
      suspicious_count: suspiciousCount,
      genuine_count: total - suspiciousCount,
      overall_positive_pct: total ? Math.round((positiveCount / total) * 100) : 0,
      suspicious_pct: total ? Math.round((suspiciousCount / total) * 100) : 0,
      aspect_stats: aspectStats,
    };
  });
}

export function getDashboardStats(productId?: string) {
  const reviews = queryReviews({ product_id: productId });
  const total = reviews.length;
  const positive = reviews.filter((r) => r.sentiment === 'Positive').length;
  const negative = reviews.filter((r) => r.sentiment === 'Negative').length;
  const neutral = reviews.filter((r) => r.sentiment === 'Neutral').length;
  const suspicious = reviews.filter((r) => r.fake_prediction === 'Potentially suspicious').length;
  const genuine = total - suspicious;
  const demoCount = reviews.filter((r) => r.is_demo).length;

  const aspectBreakdown = PRODUCT_ASPECTS.map((aspect) => {
    let pos = 0;
    let neg = 0;
    let neu = 0;
    for (const rev of reviews) {
      for (const asp of rev.aspects) {
        if (asp.aspect === aspect) {
          if (asp.sentiment === 'Positive') pos += 1;
          else if (asp.sentiment === 'Negative') neg += 1;
          else neu += 1;
        }
      }
    }
    const mentions = pos + neg + neu;
    return {
      aspect,
      positive: pos,
      negative: neg,
      neutral: neu,
      total: mentions,
      approval_rate: mentions ? Math.round((pos / mentions) * 100) : 0,
    };
  });

  const mostAppreciated = [...aspectBreakdown]
    .filter((a) => a.total > 0)
    .sort((a, b) => b.positive - a.positive || b.approval_rate - a.approval_rate)
    .slice(0, 3);

  const mostCriticized = [...aspectBreakdown]
    .filter((a) => a.total > 0)
    .sort((a, b) => b.negative - a.negative || a.approval_rate - b.approval_rate)
    .slice(0, 3);

  const ratingDistribution = [1, 2, 3, 4, 5].map((star) => {
    const matching = reviews.filter((r) => Math.round(r.rating) === star);
    return {
      rating: `${star} Star`,
      stars: star,
      count: matching.length,
      genuine: matching.filter((r) => r.fake_prediction === 'Likely genuine').length,
      suspicious: matching.filter((r) => r.fake_prediction === 'Potentially suspicious').length,
    };
  });

  const datasets = db
    .prepare('SELECT * FROM datasets ORDER BY id DESC LIMIT 10')
    .all() as Array<Record<string, unknown>>;

  return {
    summary: {
      total_reviews: total,
      positive_reviews: positive,
      negative_reviews: negative,
      neutral_reviews: neutral,
      suspicious_reviews: suspicious,
      genuine_reviews: genuine,
      avg_rating: total
        ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / total).toFixed(2))
        : 0,
      has_demo_data: demoCount > 0,
      demo_count: demoCount,
      user_uploaded_count: total - demoCount,
    },
    sentiment_distribution: [
      { name: 'Positive', value: positive },
      { name: 'Neutral', value: neutral },
      { name: 'Negative', value: negative },
    ],
    authenticity_distribution: [
      { name: 'Likely genuine', value: genuine },
      { name: 'Potentially suspicious', value: suspicious },
    ],
    aspect_breakdown: aspectBreakdown,
    most_appreciated_aspects: mostAppreciated,
    most_criticized_aspects: mostCriticized,
    rating_distribution: ratingDistribution,
    datasets,
    ml_metrics: mlEngine.getMetrics(),
  };
}

export function logReportExport(title: string, format: string, totalReviews: number): void {
  db.prepare('INSERT INTO analysis_reports (title, format, total_reviews) VALUES (?, ?, ?)').run(
    title,
    format,
    totalReviews
  );
}

export function getRecentReports() {
  return db.prepare('SELECT * FROM analysis_reports ORDER BY id DESC LIMIT 12').all();
}
