import { AlertCircle, CheckCircle2, FileUp, RotateCcw, Send, Trash2 } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { AuthenticityLabelText, SentimentLabelText } from '../components/StatusLabels';
import { apiService } from '../services/api';
import type { SingleAnalyzeResponse, StoredReviewRecord } from '../types';

interface UploadReviewsPageProps {
  onDataChanged: () => Promise<void>;
}

const SAMPLE_PRESETS = [
  {
    label: 'Mixed Camera & Battery',
    product: 'NovaPhone X1 Pro',
    rating: 4,
    text: 'The camera is excellent, but the battery drains quickly.',
  },
  {
    label: 'Suspicious Rating Mismatch',
    product: 'AeroBook Ultra 14',
    rating: 5,
    text: 'Horrible broken laptop, screen flickers badly and customer service refused a refund.',
  },
  {
    label: 'Promotional Spam Pattern',
    product: 'Volecity ANC Studio',
    rating: 5,
    text: 'BEST HEADPHONES EVER BUY NOW 100% AMAZING MUST BUY FIVE STARS PERFECT EVERYTHING!!!',
  },
];

const CATEGORIES = ['Smartphones', 'Laptops', 'Audio', 'Wearables', 'Tablets', 'Accessories'];

export function UploadReviewsPage({ onDataChanged }: UploadReviewsPageProps) {
  const [mode, setMode] = useState<'single' | 'csv'>('single');

  // Single review form state
  const [productName, setProductName] = useState('NovaPhone X1 Pro');
  const [category, setCategory] = useState('Smartphones');
  const [rating, setRating] = useState(4);
  const [reviewerId, setReviewerId] = useState('REV-1042');
  const [reviewText, setReviewText] = useState('The camera is excellent, but the battery drains quickly.');
  const [saveToDb, setSaveToDb] = useState(true);
  const [singleResult, setSingleResult] = useState<SingleAnalyzeResponse | null>(null);
  const [singleLoading, setSingleLoading] = useState(false);

  // CSV upload state
  const [csvFileName, setCsvFileName] = useState('');
  const [csvContent, setCsvContent] = useState('');
  const [csvCategory, setCsvCategory] = useState('Consumer Electronics');
  const [replaceDemo, setReplaceDemo] = useState(true);
  const [csvPreviewRows, setCsvPreviewRows] = useState<string[][]>([]);
  const [uploadedReviews, setUploadedReviews] = useState<StoredReviewRecord[]>([]);
  const [csvLoading, setCsvLoading] = useState(false);

  // Shared feedback notifications
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSingleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!reviewText.trim()) {
      setErrorMsg('Please enter review text before analyzing.');
      return;
    }

    setSingleLoading(true);
    try {
      const res = await apiService.analyzeSingle({
        product_name: productName,
        category,
        rating,
        reviewer_id: reviewerId,
        review_text: reviewText,
        save: saveToDb,
      });
      setSingleResult(res);
      if (res.saved) {
        await onDataChanged();
        setSuccessMsg('Review analyzed and stored in SQLite database.');
      } else {
        setSuccessMsg('Review analyzed in preview mode (not saved to database).');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to analyze review.');
    } finally {
      setSingleLoading(false);
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setErrorMsg(null);
    setSuccessMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setErrorMsg('Please select a valid .csv file.');
      return;
    }

    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      setCsvContent(text);
      const lines = text
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0)
        .slice(0, 6)
        .map((line) => line.split(',').map((c) => c.replace(/^"|"$/g, '').trim()));
      setCsvPreviewRows(lines);
    };
    reader.readAsText(file);
  }

  async function handleCsvUpload() {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!csvContent.trim()) {
      setErrorMsg('Please choose a CSV file first.');
      return;
    }
    setCsvLoading(true);
    try {
      const res = await apiService.uploadCsv({
        csv_content: csvContent,
        dataset_name: csvFileName || 'Uploaded CSV Dataset',
        category: csvCategory,
        replace_demo: replaceDemo,
      });
      setUploadedReviews(res.reviews);
      await onDataChanged();
      const warningText = res.warnings.length > 0 ? ` (${res.warnings.join(' ')})` : '';
      setSuccessMsg(`${res.message}${warningText}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'CSV upload failed.');
    } finally {
      setCsvLoading(false);
    }
  }

  async function handleLoadDemo() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setCsvLoading(true);
    try {
      const res = await apiService.loadDemoDataset();
      await onDataChanged();
      setSuccessMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reload sample dataset.');
    } finally {
      setCsvLoading(false);
    }
  }

  async function handleClearAll() {
    setErrorMsg(null);
    setSuccessMsg(null);
    setCsvLoading(true);
    try {
      const res = await apiService.resetReviews();
      setUploadedReviews([]);
      await onDataChanged();
      setSuccessMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to clear database.');
    } finally {
      setCsvLoading(false);
    }
  }

  function downloadTemplateCsv() {
    const sample = [
      'Product_ID,Product_Name,Category,Review_Text,Rating,Review_Date,Reviewer_ID',
      'PROD-201,PixelLens Pro,Smartphones,"The camera is excellent, but the battery drains quickly.",4,2026-11-10,REV-3001',
      'PROD-202,ZenBook Air,Laptops,"Crisp display and fast performance, though customer service was slow.",4,2026-11-12,REV-3002',
    ].join('\n');
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'review_upload_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Mode Switch + Dataset Utilities */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 self-start">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              mode === 'single' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Single Review Entry
          </button>
          <button
            type="button"
            onClick={() => setMode('csv')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              mode === 'csv' ? 'bg-white text-[#0B192C] shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            CSV Dataset Upload
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLoadDemo}
            disabled={csvLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reload Sample Dataset</span>
          </button>
          <button
            type="button"
            onClick={handleClearAll}
            disabled={csvLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Database</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {errorMsg && (
        <div className="flex items-center gap-2.5 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2.5 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {mode === 'single' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSingleSubmit} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Analyze Individual Product Review</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Test custom reviews or select a preset to inspect preprocessing, ABSA, and fake review detection.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {SAMPLE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setProductName(preset.product);
                    setRating(preset.rating);
                    setReviewText(preset.text);
                  }}
                  className="px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name</label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Star Rating (1–5)</label>
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {[5, 4, 3, 2, 1].map((s) => (
                    <option key={s} value={s}>
                      {s} Star{s > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reviewer ID (Optional)</label>
                <input
                  type="text"
                  value={reviewerId}
                  onChange={(e) => setReviewerId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Review Text</label>
              <textarea
                rows={4}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="Enter a detailed product review mentioning camera, battery, display, price, quality, or service..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={saveToDb}
                onChange={(e) => setSaveToDb(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Persist review and ML results to SQLite database</span>
            </label>

            <button
              type="submit"
              disabled={singleLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              <Send className="h-4 w-4" />
              <span>{singleLoading ? 'Running ML Pipeline...' : 'Analyze Review'}</span>
            </button>
          </form>

          {/* Single Analysis Output */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">Real-Time ML Analysis Output</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Preprocessing tokens, overall sentiment, aspect-wise breakdown, and authenticity screening
              </p>
            </div>

            {!singleResult ? (
              <div className="py-16 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                Submit a review on the left to inspect its full NLP and machine learning analysis.
              </div>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                    <p className="text-xs text-slate-500 mb-1">Overall Sentiment</p>
                    <SentimentLabelText
                      sentiment={singleResult.analysis.sentiment}
                      confidence={singleResult.analysis.sentiment_confidence}
                    />
                  </div>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                    <p className="text-xs text-slate-500 mb-1">Authenticity Prediction</p>
                    <AuthenticityLabelText
                      prediction={singleResult.analysis.fake_prediction}
                      confidence={singleResult.analysis.fake_confidence}
                    />
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-semibold text-slate-700 mb-2">Aspect-Based Sentiment Results</h4>
                  {singleResult.analysis.aspects.length === 0 ? (
                    <p className="text-xs text-slate-500">No specific product aspects detected in this review.</p>
                  ) : (
                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                      {singleResult.analysis.aspects.map((asp, idx) => (
                        <div key={idx} className="p-3 flex items-center justify-between gap-4">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{asp.aspect}</p>
                            <p className="text-xs text-slate-500 italic">"{asp.evidence_clause}"</p>
                          </div>
                          <SentimentLabelText sentiment={asp.sentiment} confidence={asp.confidence} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <h4 className="text-xs font-semibold text-slate-700">Data Preprocessing &amp; Explanation</h4>
                  <p className="text-xs text-slate-600 font-mono">
                    Cleaned: {singleResult.analysis.preprocessing.cleaned_text}
                  </p>
                  <p className="text-xs text-slate-600 font-mono">
                    Filtered Tokens ({singleResult.analysis.preprocessing.filtered_tokens.length}):{' '}
                    {singleResult.analysis.preprocessing.filtered_tokens.join(', ')}
                  </p>
                  <p className="text-sm text-slate-800 pt-1">{singleResult.analysis.explanation}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Upload Customer Review CSV Dataset</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Supported columns: Product_ID, Product_Name, Category, Review_Text (required), Rating, Review_Date, Reviewer_ID
                </p>
              </div>
              <button
                type="button"
                onClick={downloadTemplateCsv}
                className="px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap shrink-0 self-start"
              >
                Download CSV Template
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Select CSV File</label>
                <label className="flex items-center justify-center gap-3 px-4 py-6 border-2 border-dashed border-slate-300 hover:border-blue-600 rounded-xl cursor-pointer bg-slate-50 transition-colors">
                  <FileUp className="h-5 w-5 text-blue-700" />
                  <span className="text-sm text-slate-700 font-medium">
                    {csvFileName ? `Selected: ${csvFileName}` : 'Choose a .csv dataset file from your computer'}
                  </span>
                  <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
                </label>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Default Category (if missing)</label>
                  <select
                    value={csvCategory}
                    onChange={(e) => setCsvCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Consumer Electronics">Consumer Electronics</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceDemo}
                    onChange={(e) => setReplaceDemo(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700"
                  />
                  <span>Replace demonstration data on upload</span>
                </label>
              </div>
            </div>

            {csvPreviewRows.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">Raw CSV File Preview (First 5 Rows)</p>
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        {csvPreviewRows[0].map((col, idx) => (
                          <th key={idx} className="py-2 px-3 font-semibold text-slate-700 whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {csvPreviewRows.slice(1).map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="py-2 px-3 text-slate-600 max-w-[220px] truncate">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleCsvUpload}
              disabled={csvLoading || !csvContent}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {csvLoading ? 'Validating & Analyzing Dataset...' : 'Validate, Analyze & Save to SQLite'}
            </button>
          </div>

          {uploadedReviews.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Analyzed Uploaded Reviews ({uploadedReviews.length})
              </h3>
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Product</th>
                      <th className="py-2.5 px-3 font-semibold">Review</th>
                      <th className="py-2.5 px-3 font-semibold">Sentiment</th>
                      <th className="py-2.5 px-3 font-semibold">Aspects</th>
                      <th className="py-2.5 px-3 font-semibold">Authenticity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {uploadedReviews.slice(0, 25).map((rev) => (
                      <tr key={rev.id}>
                        <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">{rev.product_name}</td>
                        <td className="py-2.5 px-3 text-slate-700 max-w-xs truncate">{rev.review_text}</td>
                        <td className="py-2.5 px-3">
                          <SentimentLabelText sentiment={rev.sentiment} confidence={rev.sentiment_confidence} />
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {rev.aspects.map((a) => `${a.aspect}:${a.sentiment}`).join(', ') || 'None'}
                        </td>
                        <td className="py-2.5 px-3">
                          <AuthenticityLabelText prediction={rev.fake_prediction} confidence={rev.fake_confidence} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
