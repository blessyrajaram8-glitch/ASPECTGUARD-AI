export interface ParsedReviewInput {
  product_id: string;
  product_name: string;
  category: string;
  review_text: string;
  rating: number;
  review_date: string;
  reviewer_id: string;
}

export interface CsvParseResult {
  rows: ParsedReviewInput[];
  total_raw_rows: number;
  skipped_empty_rows: number;
  missing_values_imputed: number;
  warnings: string[];
}

function parseCsvLines(csvContent: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentVal = '';
  let inQuotes = false;

  const text = csvContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (ch === '"') {
      if (inQuotes && next === '"') {
        currentVal += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      currentRow.push(currentVal.trim());
      currentVal = '';
    } else if (ch === '\n' && !inQuotes) {
      currentRow.push(currentVal.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentVal = '';
    } else {
      currentVal += ch;
    }
  }

  if (currentVal.length > 0 || currentRow.length > 0) {
    currentRow.push(currentVal.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

export function parseReviewsCsv(
  csvContent: string,
  defaultCategory = 'General Electronics'
): CsvParseResult {
  const matrix = parseCsvLines(csvContent);
  if (matrix.length < 2) {
    throw new Error('CSV file must include a header row and at least one review record.');
  }

  const rawHeaders = matrix[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, '_'));

  const findCol = (candidates: string[]) =>
    rawHeaders.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

  const idxText = findCol(['review_text', 'review', 'text', 'comment', 'body', 'content']);
  if (idxText === -1) {
    throw new Error(
      'Missing required review text column. Expected a column named "Review_Text" (or "review", "text", "comment").'
    );
  }

  const idxProdId = findCol(['product_id', 'prod_id', 'sku', 'asin']);
  const idxProdName = findCol(['product_name', 'product', 'title', 'item_name']);
  const idxCategory = findCol(['category', 'product_category', 'department']);
  const idxRating = findCol(['rating', 'stars', 'score']);
  const idxDate = findCol(['review_date', 'date', 'created_at', 'timestamp']);
  const idxReviewer = findCol(['reviewer_id', 'user_id', 'author_id', 'customer_id']);

  const parsed: ParsedReviewInput[] = [];
  let skippedEmpty = 0;
  let imputedCount = 0;
  const warnings: string[] = [];

  for (let r = 1; r < matrix.length; r++) {
    const row = matrix[r];
    const reviewText = (row[idxText] ?? '').trim();
    if (!reviewText) {
      skippedEmpty += 1;
      continue;
    }

    let productName = idxProdName >= 0 ? (row[idxProdName] ?? '').trim() : '';
    let productId = idxProdId >= 0 ? (row[idxProdId] ?? '').trim() : '';
    let category = idxCategory >= 0 ? (row[idxCategory] ?? '').trim() : '';
    let ratingRaw = idxRating >= 0 ? (row[idxRating] ?? '').trim() : '';
    let reviewDate = idxDate >= 0 ? (row[idxDate] ?? '').trim() : '';
    let reviewerId = idxReviewer >= 0 ? (row[idxReviewer] ?? '').trim() : '';

    if (!productName) {
      productName = productId ? `Product ${productId}` : 'Unspecified Product';
      imputedCount += 1;
    }
    if (!productId) {
      productId = `PROD-${productName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || r}`;
      imputedCount += 1;
    }
    if (!category) {
      category = defaultCategory;
      imputedCount += 1;
    }

    let rating = Number.parseFloat(ratingRaw);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      rating = 3;
      imputedCount += 1;
    } else {
      rating = Math.round(rating * 10) / 10;
    }

    if (!reviewDate) {
      reviewDate = new Date().toISOString().slice(0, 10);
      imputedCount += 1;
    }
    if (!reviewerId) {
      reviewerId = `ANON-${r}`;
      imputedCount += 1;
    }

    parsed.push({
      product_id: productId,
      product_name: productName,
      category,
      review_text: reviewText,
      rating,
      review_date: reviewDate,
      reviewer_id: reviewerId,
    });
  }

  if (skippedEmpty > 0) {
    warnings.push(`Skipped ${skippedEmpty} row(s) with empty Review_Text.`);
  }
  if (imputedCount > 0) {
    warnings.push(`Imputed ${imputedCount} missing metadata field(s) using safe defaults.`);
  }
  if (parsed.length === 0) {
    throw new Error('No valid review rows were found after validating Review_Text.');
  }

  return {
    rows: parsed,
    total_raw_rows: matrix.length - 1,
    skipped_empty_rows: skippedEmpty,
    missing_values_imputed: imputedCount,
    warnings,
  };
}
