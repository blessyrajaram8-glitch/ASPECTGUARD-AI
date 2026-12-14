import { Download, FileText } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { useEffect, useState } from 'react';
import { apiService } from '../services/api';
import type { DashboardResponse, ProductSummary } from '../types';

interface ReportsPageProps {
  products: ProductSummary[];
  dashboard: DashboardResponse | null;
}

export function ReportsPage({ products, dashboard }: ReportsPageProps) {
  const [selectedProduct, setSelectedProduct] = useState('all');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [recentExports, setRecentExports] = useState<
    Array<{ id: number; title: string; format: string; total_reviews: number; created_at: string }>
  >([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    apiService
      .getReportJson(selectedProduct)
      .then((res) => setRecentExports(res.recent_exports || []))
      .catch(() => {});
  }, [selectedProduct]);

  function handleDownloadCsv() {
    setStatusMessage('Downloading CSV analysis report...');
    window.location.href = apiService.getCsvDownloadUrl(selectedProduct);
  }

  async function handleDownloadPdf() {
    setExportingPdf(true);
    setStatusMessage(null);
    try {
      const report = await apiService.getReportJson(selectedProduct);
      setRecentExports(report.recent_exports || []);

      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      let y = 48;

      doc.setFillColor(11, 25, 44);
      doc.rect(0, 0, pageWidth, 88, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.text('AI-Powered Product Review Analysis Report', 40, 42);
      doc.setFontSize(10);
      doc.text(
        `Generated: ${new Date(report.generated_at).toLocaleString()} | Scope: ${
          selectedProduct === 'all' ? 'All Products' : selectedProduct
        }`,
        40,
        64
      );

      y = 118;
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(12);
      doc.text('1. Executive Summary', 40, y);
      y += 20;

      doc.setFontSize(10);
      const sum = report.summary;
      const summaryLines = [
        `Total Reviews Analyzed: ${sum.total_reviews} (Average Star Rating: ${sum.avg_rating} / 5)`,
        `Sentiment Breakdown: Positive = ${sum.positive_reviews} | Neutral = ${sum.neutral_reviews} | Negative = ${sum.negative_reviews}`,
        `Authenticity Screening: Likely Genuine = ${sum.genuine_reviews} | Potentially Suspicious = ${sum.suspicious_reviews}`,
      ];
      for (const line of summaryLines) {
        doc.text(line, 44, y);
        y += 16;
      }

      y += 12;
      doc.setFontSize(12);
      doc.text('2. Aspect-Based Sentiment Summary', 40, y);
      y += 18;

      doc.setFontSize(9.5);
      for (const asp of report.aspect_breakdown) {
        if (y > 750) {
          doc.addPage();
          y = 48;
        }
        doc.text(
          `${asp.aspect.padEnd(18)} Positive: ${String(asp.positive).padEnd(4)} Neutral: ${String(
            asp.neutral
          ).padEnd(4)} Negative: ${String(asp.negative).padEnd(4)} Approval: ${asp.approval_rate}%`,
          44,
          y
        );
        y += 15;
      }

      y += 12;
      doc.setFontSize(12);
      doc.text('3. Machine Learning Test Evaluation (Zero Leakage Split)', 40, y);
      y += 18;
      doc.setFontSize(9.5);
      const sm = report.ml_metrics.sentiment_model;
      const fm = report.ml_metrics.fake_review_model;
      doc.text(
        `Sentiment Classifier: Accuracy ${(sm.accuracy * 100).toFixed(1)}% | Precision ${(sm.precision_macro * 100).toFixed(1)}% | Recall ${(sm.recall_macro * 100).toFixed(1)}% | F1 ${(sm.f1_macro * 100).toFixed(1)}%`,
        44,
        y
      );
      y += 15;
      doc.text(
        `Fake Review Classifier: Accuracy ${(fm.accuracy * 100).toFixed(1)}% | Precision ${(fm.precision_macro * 100).toFixed(1)}% | Recall ${(fm.recall_macro * 100).toFixed(1)}% | F1 ${(fm.f1_macro * 100).toFixed(1)}%`,
        44,
        y
      );
      y += 22;

      doc.setFontSize(12);
      doc.text('4. Sample Analyzed Reviews & Explanations', 40, y);
      y += 18;
      doc.setFontSize(9);

      for (const rev of report.reviews.slice(0, 12)) {
        if (y > 720) {
          doc.addPage();
          y = 48;
        }
        doc.setFont('helvetica', 'bold');
        doc.text(
          `[${rev.product_name}] Rating: ${rev.rating}/5 | Sentiment: ${rev.sentiment} | Screening: ${rev.fake_prediction}`,
          44,
          y
        );
        y += 13;
        doc.setFont('helvetica', 'normal');
        const wrappedText = doc.splitTextToSize(`Review: "${rev.review_text}"`, pageWidth - 88);
        doc.text(wrappedText, 44, y);
        y += wrappedText.length * 12 + 4;
        const wrappedExp = doc.splitTextToSize(`Analysis: ${rev.explanation}`, pageWidth - 88);
        doc.text(wrappedExp, 44, y);
        y += wrappedExp.length * 12 + 10;
      }

      doc.save('aspectguard_review_analysis_report.pdf');
      setStatusMessage('PDF report exported successfully.');
    } finally {
      setExportingPdf(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Generate &amp; Export Analysis Reports</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Export structured sentiment predictions, ABSA breakdown, fake-review screening signals, and model evaluation metrics in CSV or PDF format
            </p>
          </div>

          <select
            value={selectedProduct}
            onChange={(e) => setSelectedProduct(e.target.value)}
            className="px-3.5 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900"
          >
            <option value="all">All Products ({products.length})</option>
            {products.map((p) => (
              <option key={p.product_id} value={p.product_id}>
                {p.product_name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV Report</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B192C] hover:bg-slate-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
          >
            <FileText className="h-4 w-4" />
            <span>{exportingPdf ? 'Building PDF...' : 'Export PDF Report'}</span>
          </button>
        </div>

        {statusMessage && (
          <p className="text-xs font-medium text-emerald-700">{statusMessage}</p>
        )}
      </div>

      {/* Executive Preview */}
      {dashboard && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900">Report Summary Preview</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <p className="text-xs text-slate-500">Total Records</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                {dashboard.summary.total_reviews}
              </p>
            </div>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <p className="text-xs text-slate-500">Positive / Negative</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                {dashboard.summary.positive_reviews} / {dashboard.summary.negative_reviews}
              </p>
            </div>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <p className="text-xs text-slate-500">Suspicious Flagged</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-red-700">
                {dashboard.summary.suspicious_reviews}
              </p>
            </div>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <p className="text-xs text-slate-500">Sentiment Model F1</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-blue-700">
                {(dashboard.ml_metrics.sentiment_model.f1_macro * 100).toFixed(1)}%
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Export History */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <h3 className="text-base font-bold text-slate-900">Recent Report Exports (SQLite Log)</h3>
        {recentExports.length === 0 ? (
          <p className="text-sm text-slate-500">No reports exported yet.</p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Report Title</th>
                  <th className="py-2.5 px-4 font-semibold">Format</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Rows Included</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {recentExports.map((exp) => (
                  <tr key={exp.id}>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{exp.title}</td>
                    <td className="py-2.5 px-4 font-mono text-blue-700 font-semibold">{exp.format}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{exp.total_reviews}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-500">{exp.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
