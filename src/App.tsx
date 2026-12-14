import { useCallback, useEffect, useState } from 'react';
import { MobileTopToggle, Sidebar } from './components/Sidebar';
import { AspectAnalysisPage } from './pages/AspectAnalysisPage';
import { DashboardPage } from './pages/DashboardPage';
import { FakeReviewDetectionPage } from './pages/FakeReviewDetectionPage';
import { HomePage } from './pages/HomePage';
import { ProductComparisonPage } from './pages/ProductComparisonPage';
import { ReportsPage } from './pages/ReportsPage';
import { SentimentAnalysisPage } from './pages/SentimentAnalysisPage';
import { UploadReviewsPage } from './pages/UploadReviewsPage';
import { apiService } from './services/api';
import type { DashboardResponse, PageId, ProductSummary, StoredReviewRecord } from './types';

const PAGE_TITLES: Record<PageId, { title: string; subtitle: string }> = {
  home: { title: 'Home', subtitle: 'Project Overview' },
  dashboard: {
    title: 'Analytics Dashboard',
    subtitle: 'Overall review sentiment, aspect breakdown, and authenticity metrics',
  },
  upload: {
    title: 'Upload & Analyze Reviews',
    subtitle: 'Enter individual reviews or upload validated CSV datasets',
  },
  sentiment: {
    title: 'Sentiment Analysis',
    subtitle: 'NLP preprocessing, polarity predictions, and held-out test metrics',
  },
  aspects: {
    title: 'Aspect-Based Sentiment Analysis',
    subtitle: 'Independent clause-level sentiment across 8 product dimensions',
  },
  'fake-detection': {
    title: 'Fake Review Detection',
    subtitle: 'Probabilistic screening for duplicate, mismatched, and spam patterns',
  },
  compare: {
    title: 'Product Comparison',
    subtitle: 'Side-by-side aspect and authenticity benchmarking',
  },
  reports: {
    title: 'Reports & Export',
    subtitle: 'Download structured CSV and PDF analysis documentation',
  },
};

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('home');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState('all');
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [reviews, setReviews] = useState<StoredReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const fetchAllData = useCallback(async (productId = selectedProduct) => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [dashRes, prodRes, revRes] = await Promise.all([
        apiService.getDashboard(productId),
        apiService.getProducts(),
        apiService.getReviews({ product_id: productId }),
      ]);
      setDashboard(dashRes);
      setProducts(prodRes.products);
      setReviews(revRes.reviews);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to reach analysis API.');
    } finally {
      setLoading(false);
    }
  }, [selectedProduct]);

  useEffect(() => {
    fetchAllData(selectedProduct);
  }, [selectedProduct, fetchAllData]);

  if (activePage === 'home') {
    return <HomePage onNavigate={setActivePage} dashboard={dashboard} />;
  }

  const meta = PAGE_TITLES[activePage];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        mobileOpen={mobileOpen}
        onToggleMobile={() => setMobileOpen((prev) => !prev)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <MobileTopToggle onOpen={() => setMobileOpen(true)} />
            <div className="min-w-0">
              <h1 className="font-display text-lg font-bold text-[#0B192C] truncate">{meta.title}</h1>
              <p className="text-xs text-slate-500 truncate">{meta.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActivePage('upload')}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Analyze New Review
          </button>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {errorBanner && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
              {errorBanner}
            </div>
          )}

          {activePage === 'dashboard' && (
            <DashboardPage
              dashboard={dashboard}
              products={products}
              reviews={reviews}
              selectedProduct={selectedProduct}
              onSelectProduct={setSelectedProduct}
              onRefresh={() => fetchAllData(selectedProduct)}
              onNavigate={setActivePage}
              loading={loading}
            />
          )}

          {activePage === 'upload' && (
            <UploadReviewsPage onDataChanged={() => fetchAllData(selectedProduct)} />
          )}

          {activePage === 'sentiment' && (
            <SentimentAnalysisPage reviews={reviews} dashboard={dashboard} />
          )}

          {activePage === 'aspects' && (
            <AspectAnalysisPage
              dashboard={dashboard}
              reviews={reviews}
              products={products}
              selectedProduct={selectedProduct}
              onSelectProduct={setSelectedProduct}
            />
          )}

          {activePage === 'fake-detection' && (
            <FakeReviewDetectionPage reviews={reviews} dashboard={dashboard} />
          )}

          {activePage === 'compare' && <ProductComparisonPage products={products} />}

          {activePage === 'reports' && <ReportsPage products={products} dashboard={dashboard} />}
        </main>
      </div>
    </div>
  );
}
