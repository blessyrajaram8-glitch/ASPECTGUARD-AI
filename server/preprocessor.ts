import type { PreprocessingSummary } from './types.ts';

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'into', 'this',
  'that', 'these', 'those', 'it', 'its', 'i', 'me', 'my', 'we', 'our', 'you', 'your',
  'he', 'she', 'they', 'them', 'their', 'have', 'has', 'had', 'do', 'does', 'did',
  'will', 'would', 'could', 'should', 'can', 'so', 'if', 'about', 'just', 'than',
  'then', 'there', 'here', 'when', 'where', 'which', 'who', 'what', 'all', 'also',
  'am', 'only', 'very', 'really', 'quite',
]);

// Keep negation and contrast words intact for sentiment & ABSA accuracy
const KEEP_TOKENS = new Set([
  'not', 'no', 'never', 'neither', 'nor', 'hardly', 'barely', 'scarcely',
  'without', 'but', 'however', 'although', 'though', 'yet', 'despite',
  'cant', "can't", 'wont', "won't", 'dont', "don't", 'isnt', "isn't",
  'didnt', "didn't", 'doesnt', "doesn't", 'wasnt', "wasn't",
]);

export function cleanText(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\w\s'.,!?%-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeForVector(raw: string): string {
  return cleanText(raw)
    .toLowerCase()
    .replace(/[.,!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(text: string): string[] {
  const normalized = normalizeForVector(text);
  if (!normalized) return [];
  return normalized.split(' ').filter((t) => t.length > 0);
}

export function removeStopwords(tokens: string[]): string[] {
  return tokens.filter((t) => KEEP_TOKENS.has(t) || (!STOPWORDS.has(t) && t.length > 1));
}

export function jaccardSimilarity(tokensA: string[], tokensB: string[]): number {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function preprocessReview(
  rawText: string,
  existingCleanedCorpus: string[] = []
): PreprocessingSummary {
  const cleaned = cleanText(rawText);
  const lowered = normalizeForVector(rawText);
  const tokens = tokenize(rawText);
  const filteredTokens = removeStopwords(tokens);

  let maxSimilarity = 0;
  let isDuplicate = false;

  for (const existing of existingCleanedCorpus) {
    if (!existing) continue;
    if (existing === lowered) {
      maxSimilarity = 1;
      isDuplicate = true;
      break;
    }
    const sim = jaccardSimilarity(filteredTokens, removeStopwords(tokenize(existing)));
    if (sim > maxSimilarity) {
      maxSimilarity = sim;
    }
    if (sim >= 0.85) {
      isDuplicate = true;
    }
  }

  return {
    original_text: rawText,
    cleaned_text: lowered,
    tokens,
    filtered_tokens: filteredTokens,
    token_count: tokens.length,
    char_count: rawText.trim().length,
    is_duplicate: isDuplicate,
    max_similarity: Number(maxSimilarity.toFixed(3)),
  };
}
