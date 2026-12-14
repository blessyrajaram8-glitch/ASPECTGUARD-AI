import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { parseReviewsCsv } from './server/csvParser.ts';
import {
  db,
  getDashboardStats,
  getProductsSummary,
  getRecentReports,
  ingestAndAnalyzeReviews,
  loadSampleDemoDataset,
  logReportExport,
  queryReviews,
  seedDatabaseIfEmpty,
} from './server/db.ts';
import { mlEngine } from './server/mlEngine.ts';
import { preprocessReview } from './server/preprocessor.ts';

async function startServer() {
  seedDatabaseIfEmpty();

  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));
  app.use(express.text({ type: 'text/csv', limit: '10mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', database: 'sqlite', ml_ready: true });
  });

  // POST /api/upload — Upload & validate CSV dataset, preprocess, analyze, and store in SQLite
  app.post('/api/upload', (req, res) => {
    try {
      const csvText =
        typeof req.body === 'string'
          ? req.body
          : typeof req.body?.csv_content === 'string'
          ? req.body.csv_content
          : '';

      const datasetName =
        typeof req.body?.dataset_name === 'string' && req.body.dataset_name.trim()
          ? req.body.dataset_name.trim()
          : `Uploaded Dataset (${new Date().toISOString().slice(0, 10)})`;

      const category =
        typeof req.body?.category === 'string' && req.body.category.trim()
          ? req.body.category.trim()
          : 'Consumer Electronics';

      const replaceDemo = Boolean(req.body?.replace_demo);

      if (!csvText.trim()) {
        res.status(400).json({ error: 'No CSV content provided. Please upload a valid .csv file.' });
        return;
      }

      const parsed = parseReviewsCsv(csvText, category);

      if (replaceDemo) {
        db.exec('DELETE FROM reviews WHERE is_demo = 1; DELETE FROM datasets WHERE is_demo = 1;');
      }

      const result = ingestAndAnalyzeReviews({
        datasetName,
        category,
        rows: parsed.rows,
        skippedRows: parsed.skipped_empty_rows,
        imputedFields: parsed.missing_values_imputed,
        isDemo: false,
      });

      res.json({
        message: `Successfully validated and analyzed ${result.inserted.length} reviews.`,
        dataset_id: result.datasetId,
        dataset_name: datasetName,
        total_raw_rows: parsed.total_raw_rows,
        analyzed_count: result.inserted.length,
        skipped_empty_rows: parsed.skipped_empty_rows,
        missing_values_imputed: parsed.missing_values_imputed,
        warnings: parsed.warnings,
        reviews: result.inserted,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to parse and upload CSV dataset.';
      res.status(400).json({ error: msg });
    }
  });

  // POST /api/analyze — Analyze individual review (optionally persist to SQLite)
  app.post('/api/analyze', (req, res) => {
    try {
      const reviewText = String(req.body?.review_text ?? '').trim();
      if (!reviewText) {
        res.status(400).json({ error: 'Review text is required.' });
        return;
      }

      const productName = String(req.body?.product_name ?? 'Custom Evaluated Product').trim() || 'Custom Evaluated Product';
      const productId =
        String(req.body?.product_id ?? '').trim() ||
        `PROD-${productName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'CUSTOM'}`;
      const category = String(req.body?.category ?? 'Consumer Electronics').trim() || 'Consumer Electronics';
      const rating = Math.min(5, Math.max(1, Number(req.body?.rating ?? 4) || 4));
      const reviewerId = String(req.body?.reviewer_id ?? 'USER-DIRECT').trim() || 'USER-DIRECT';
      const reviewDate = String(req.body?.review_date ?? new Date().toISOString().slice(0, 10));
      const saveToDb = req.body?.save !== false;

      if (saveToDb) {
        const result = ingestAndAnalyzeReviews({
          datasetName: 'Single Review Analysis Entry',
          category,
          rows: [
            {
              product_id: productId,
              product_name: productName,
              category,
              review_text: reviewText,
              rating,
              review_date: reviewDate,
              reviewer_id: reviewerId,
            },
          ],
          isDemo: false,
        });
        const stored = result.inserted[0];
        const live = mlEngine.analyzeReview({ reviewText, rating });
        res.json({
          saved: true,
          record: stored,
          analysis: live,
        });
        return;
      }

      const existingTexts = (
        db.prepare('SELECT cleaned_text FROM reviews').all() as Array<{ cleaned_text: string }>
      ).map((r) => r.cleaned_text);

      const analysis = mlEngine.analyzeReview({
        reviewText,
        rating,
        existingCleanedCorpus: existingTexts,
      });

      res.json({ saved: false, analysis });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Analysis failed.' });
    }
  });

  // POST /api/sentiment — Standalone sentiment classification endpoint
  app.post('/api/sentiment', (req, res) => {
    const reviewText = String(req.body?.review_text ?? '').trim();
    if (!reviewText) {
      res.status(400).json({ error: 'review_text is required.' });
      return;
    }
    const preprocessing = preprocessReview(reviewText);
    const sentiment = mlEngine.analyzeSentiment(reviewText);
    res.json({ preprocessing, ...sentiment });
  });

  // POST /api/aspect-analysis — Standalone ABSA endpoint
  app.post('/api/aspect-analysis', (req, res) => {
    const reviewText = String(req.body?.review_text ?? '').trim();
    if (!reviewText) {
      res.status(400).json({ error: 'review_text is required.' });
      return;
    }
    const aspects = mlEngine.analyzeAspects(reviewText);
    res.json({ review_text: reviewText, aspects });
  });

  // POST /api/fake-review-detection — Standalone fake/suspicious review detection endpoint
  app.post('/api/fake-review-detection', (req, res) => {
    const reviewText = String(req.body?.review_text ?? '').trim();
    if (!reviewText) {
      res.status(400).json({ error: 'review_text is required.' });
      return;
    }
    const rating = Math.min(5, Math.max(1, Number(req.body?.rating ?? 5) || 5));
    const reviewerBurst = Math.max(1, Number(req.body?.reviewer_burst ?? 1) || 1);
    const existingTexts = (
      db.prepare('SELECT cleaned_text FROM reviews').all() as Array<{ cleaned_text: string }>
    ).map((r) => r.cleaned_text);

    const prep = preprocessReview(reviewText, existingTexts);
    const sentiment = mlEngine.analyzeSentiment(reviewText);
    const fakeResult = mlEngine.detectFakeReview({
      reviewText,
      rating,
      sentimentResult: sentiment,
      reviewerBurst,
      maxSimilarity: prep.max_similarity,
      isDuplicate: prep.is_duplicate,
    });

    res.json({
      review_text: reviewText,
      rating,
      predicted_sentiment: sentiment.sentiment,
      is_duplicate: prep.is_duplicate,
      max_similarity: prep.max_similarity,
      ...fakeResult,
    });
  });

  // GET /api/dashboard — Aggregated analytics & ML evaluation metrics
  app.get('/api/dashboard', (req, res) => {
    const productId = typeof req.query.product_id === 'string' ? req.query.product_id : undefined;
    res.json(getDashboardStats(productId));
  });

  // GET /api/reviews — Query analyzed reviews with filters
  app.get('/api/reviews', (req, res) => {
    const reviews = queryReviews({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      product_id: typeof req.query.product_id === 'string' ? req.query.product_id : undefined,
      sentiment: typeof req.query.sentiment === 'string' ? req.query.sentiment : undefined,
      authenticity: typeof req.query.authenticity === 'string' ? req.query.authenticity : undefined,
      aspect: typeof req.query.aspect === 'string' ? req.query.aspect : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    res.json({ count: reviews.length, reviews });
  });

  // GET /api/products — Product catalog with aspect summaries
  app.get('/api/products', (_req, res) => {
    res.json({ products: getProductsSummary() });
  });

  // POST /api/compare — Compare two products side by side
  app.post('/api/compare', (req, res) => {
    const productAId = String(req.body?.product_a_id ?? '').trim();
    const productBId = String(req.body?.product_b_id ?? '').trim();
    const products = getProductsSummary();

    const productA = products.find((p) => p.product_id === productAId);
    const productB = products.find((p) => p.product_id === productBId);

    if (!productA || !productB) {
      res.status(404).json({ error: 'Please select two valid products to compare.' });
      return;
    }

    const comparisonAspects = [
      'Camera',
      'Battery',
      'Display',
      'Product Quality',
      'Performance',
      'Price',
      'Delivery',
      'Customer Service',
    ] as const;

    const aspectComparison = comparisonAspects.map((aspect) => ({
      aspect,
      productA_score: productA.aspect_stats[aspect].score,
      productA_mentions: productA.aspect_stats[aspect].total,
      productB_score: productB.aspect_stats[aspect].score,
      productB_mentions: productB.aspect_stats[aspect].total,
    }));

    res.json({
      product_a: productA,
      product_b: productB,
      aspect_comparison: aspectComparison,
    });
  });

  // GET /api/report — Export CSV or structured JSON report
  app.get('/api/report', (req, res) => {
    const format = typeof req.query.format === 'string' ? req.query.format.toLowerCase() : 'json';
    const productId = typeof req.query.product_id === 'string' ? req.query.product_id : undefined;
    const reviews = queryReviews({ product_id: productId });
    const stats = getDashboardStats(productId);

    logReportExport(
      productId && productId !== 'all' ? `Product Report (${productId})` : 'Full Review Analysis Report',
      format.toUpperCase(),
      reviews.length
    );

    if (format === 'csv') {
      const escapeCsv = (val: unknown) => {
        const s = String(val ?? '');
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const header = [
        'ID',
        'Product_ID',
        'Product_Name',
        'Category',
        'Reviewer_ID',
        'Review_Date',
        'Rating',
        'Sentiment',
        'Sentiment_Confidence',
        'Detected_Aspects',
        'Authenticity_Prediction',
        'Fake_Confidence',
        'Is_Duplicate',
        'Explanation',
        'Review_Text',
      ].join(',');

      const lines = reviews.map((r) =>
        [
          r.id,
          r.product_id,
          r.product_name,
          r.category,
          r.reviewer_id,
          r.review_date,
          r.rating,
          r.sentiment,
          r.sentiment_confidence,
          r.aspects.map((a) => `${a.aspect}:${a.sentiment}`).join('; '),
          r.fake_prediction,
          r.fake_confidence,
          r.is_duplicate ? 'Yes' : 'No',
          r.explanation,
          r.review_text,
        ]
          .map(escapeCsv)
          .join(',')
      );

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="aspectguard_review_analysis_report.csv"');
      res.send([header, ...lines].join('\n'));
      return;
    }

    res.json({
      generated_at: new Date().toISOString(),
      summary: stats.summary,
      aspect_breakdown: stats.aspect_breakdown,
      ml_metrics: stats.ml_metrics,
      reviews,
      recent_exports: getRecentReports(),
    });
  });

  // GET /api/ml-metrics — Model evaluation metrics & confusion matrices
  app.get('/api/ml-metrics', (_req, res) => {
    res.json(mlEngine.getMetrics());
  });

  // POST /api/demo/load — Reload demonstration dataset
  app.post('/api/demo/load', (_req, res) => {
    const result = loadSampleDemoDataset(true);
    res.json({
      message: `Loaded ${result.count} demonstration reviews from data/sample_reviews.csv.`,
      ...result,
    });
  });

  // DELETE /api/reviews/reset — Clear all stored reviews
  app.delete('/api/reviews/reset', (_req, res) => {
    db.exec('DELETE FROM aspect_analyses; DELETE FROM reviews; DELETE FROM datasets; DELETE FROM products;');
    res.json({ message: 'All stored review records cleared.' });
  });

  // Serve generated images from src/assets in both dev and production
  app.use('/src/assets', express.static(path.resolve(process.cwd(), 'src/assets')));

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AspectGuard AI server running on http://localhost:${PORT}`);
  });
}

startServer();
