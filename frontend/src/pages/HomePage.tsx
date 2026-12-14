import { ArrowRight, BarChart3, Layers, ShieldAlert, Upload } from 'lucide-react';
import { useState } from 'react';
import type { DashboardResponse, PageId } from '../types';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
  dashboard: DashboardResponse | null;
}

export function HomePage({ onNavigate, dashboard }: HomePageProps) {
  const [heroImgError, setHeroImgError] = useState(false);

  const totalReviews = dashboard?.summary.total_reviews ?? 0;
  const suspiciousCount = dashboard?.summary.suspicious_reviews ?? 0;
  const sentAcc = dashboard?.ml_metrics.sentiment_model.accuracy
    ? `${(dashboard.ml_metrics.sentiment_model.accuracy * 100).toFixed(1)}%`
    : 'Trained';
  const fakeAcc = dashboard?.ml_metrics.fake_review_model.accuracy
    ? `${(dashboard.ml_metrics.fake_review_model.accuracy * 100).toFixed(1)}%`
    : 'Trained';

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="font-display text-lg font-bold tracking-tight text-[#0B192C] whitespace-nowrap shrink-0"
          >
            AspectGuard AI
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600" aria-label="Home Navigation">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              Upload Reviews
            </button>
            <button
              type="button"
              onClick={() => onNavigate('aspects')}
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              Aspect Analysis
            </button>
            <button
              type="button"
              onClick={() => onNavigate('fake-detection')}
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              Fake Detection
            </button>
            <button
              type="button"
              onClick={() => onNavigate('compare')}
              className="hover:text-[#0B192C] transition-colors whitespace-nowrap shrink-0"
            >
              Compare
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0B192C] hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-12 pb-10 lg:pt-16 lg:pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div className="space-y-5">
                <p className="text-xs font-semibold tracking-wide text-blue-700">
                  B.Tech Artificial Intelligence &amp; Data Science Project
                </p>
                <h1
                  className="font-display font-bold tracking-tight text-[#0B192C] leading-[1.12]"
                  style={{ fontSize: 'clamp(2.1rem, 3.6vw, 3.25rem)', textWrap: 'balance' }}
                >
                  AI-Powered Product Review Analysis Using Aspect-Based Sentiment Analysis and Fake Review Detection
                </h1>
                <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
                  Analyze customer feedback at the feature level—separating opinions on Camera, Battery, Display, Price, Performance, Build Quality, Delivery, and Customer Service—while screening for suspicious or repetitive review patterns with transparent machine learning.
                </p>
              </div>

              <div className="pt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('upload')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#0B192C] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Upload className="h-4 w-4" />
                  <span>Upload CSV Dataset</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 bg-[#0B192C]">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/hero_review_intelligence_1797240356793.jpg"
                    alt="Consumer electronics hardware studio composition for aspect-based product review analysis"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full min-h-[300px] flex flex-col items-center justify-center p-8 text-white bg-gradient-to-br from-[#0B192C] to-blue-900">
                    <BarChart3 className="h-12 w-12 text-blue-300 mb-3" />
                    <p className="text-sm font-semibold">AspectGuard AI Review Intelligence</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Quantitative Summary Strip */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-b border-slate-200 py-6">
            <div>
              <p className="text-xs text-slate-500">Reviews Stored in SQLite</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0B192C]">
                {totalReviews}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Product Aspects Tracked</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0B192C]">8</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Held-Out Sentiment Test Acc.</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-blue-700">{sentAcc}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Fake Classifier Test Acc. · Flagged</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0B192C]">
                {fakeAcc} <span className="text-sm font-normal text-slate-500">({suspiciousCount} flagged)</span>
              </p>
            </div>
          </div>
        </section>

        {/* Core Capabilities Overview */}
        <section className="bg-slate-50 border-t border-slate-200 py-14">
          <div className="max-w-7xl mx-auto px-6 space-y-10">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B192C] tracking-tight">
                End-to-End NLP &amp; Machine Learning Pipeline
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Every uploaded review passes through deterministic text cleaning, aspect clause segmentation, sentiment classification, and authenticity risk scoring before persistence.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-7 bg-white border border-slate-200 rounded-xl p-7 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold text-blue-700">01. Aspect-Based Sentiment Analysis</p>
                  <h3 className="mt-2 text-lg font-bold text-[#0B192C]">
                    Clause-Level Multi-Aspect Extraction
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Instead of assigning one flat score to mixed feedback, syntactic discourse segmentation isolates contrasting clauses—evaluating Camera, Battery, Display, Price, Performance, Quality, Delivery, and Customer Service independently.
                  </p>
                </div>
                <div className="mt-6 p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <p className="text-xs text-slate-500">Example Input</p>
                  <p className="text-sm font-medium text-slate-900">
                    "The camera is excellent, but the battery drains quickly."
                  </p>
                  <div className="flex flex-wrap gap-6 pt-1 text-xs">
                    <span className="text-emerald-700 font-semibold">Camera: Positive</span>
                    <span className="text-red-700 font-semibold">Battery: Negative</span>
                  </div>
                </div>
              </div>

              <div className="md:col-span-5 bg-[#0B192C] text-white rounded-xl p-7 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold text-blue-300">02. Fake Review Screening</p>
                  <h3 className="mt-2 text-lg font-bold">
                    Multi-Signal Authenticity Classifier
                  </h3>
                  <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                    Combines TF-IDF text features with behavioral signals including duplicate similarity, rating-sentiment mismatch, punctuation density, and reviewer submission bursts.
                  </p>
                </div>
                <div className="mt-6 pt-5 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Output: Likely genuine / Potentially suspicious</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('fake-detection')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 hover:text-white whitespace-nowrap"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>Open Detector</span>
                  </button>
                </div>
              </div>

              <div className="md:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
                <p className="text-xs font-semibold text-blue-700">03. Preprocessing &amp; CSV Ingestion</p>
                <h3 className="mt-2 text-base font-bold text-[#0B192C]">
                  Automated Cleaning &amp; Validation
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Handles lowercasing, negation-aware stopword filtering, missing metadata imputation, and Jaccard similarity duplicate checks.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('upload')}
                  className="mt-4 text-xs font-semibold text-blue-700 hover:text-blue-900"
                >
                  Upload Reviews &rarr;
                </button>
              </div>

              <div className="md:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
                <p className="text-xs font-semibold text-blue-700">04. Product Comparison</p>
                <h3 className="mt-2 text-base font-bold text-[#0B192C]">
                  Side-by-Side Feature Benchmarking
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Compare any two products across overall sentiment, camera, battery, display, quality, and suspicious review percentage.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('compare')}
                  className="mt-4 text-xs font-semibold text-blue-700 hover:text-blue-900"
                >
                  Compare Products &rarr;
                </button>
              </div>

              <div className="md:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
                <p className="text-xs font-semibold text-blue-700">05. Exportable Reports</p>
                <h3 className="mt-2 text-base font-bold text-[#0B192C]">
                  CSV &amp; PDF Audit Documentation
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Download structured review predictions, aspect tables, and model evaluation metrics in CSV or PDF format.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('reports')}
                  className="mt-4 text-xs font-semibold text-blue-700 hover:text-blue-900"
                >
                  Generate Reports &rarr;
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#0B192C]" />
            <span>AspectGuard AI · B.Tech Artificial Intelligence &amp; Data Science</span>
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => onNavigate('dashboard')} className="hover:text-slate-900">
              Dashboard
            </button>
            <button type="button" onClick={() => onNavigate('sentiment')} className="hover:text-slate-900">
              Model Metrics
            </button>
            <button type="button" onClick={() => onNavigate('reports')} className="hover:text-slate-900">
              Reports
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
