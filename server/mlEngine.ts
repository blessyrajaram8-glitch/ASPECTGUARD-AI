import { LABELLED_BENCHMARK_CORPUS, type LabelledTrainingRow } from './labelledDataset.ts';
import { cleanText, normalizeForVector, preprocessReview, removeStopwords, tokenize } from './preprocessor.ts';
import {
  PRODUCT_ASPECTS,
  type AspectSentimentResult,
  type AuthenticityLabel,
  type ClassificationMetrics,
  type MLMetricsReport,
  type ProductAspect,
  type ReviewAnalysisOutput,
  type SentimentLabel,
} from './types.ts';

// Deterministic PRNG (Mulberry32) for reproducible stratified splitting
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  const rng = createRng(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function extractNgrams(text: string): string[] {
  const tokens = removeStopwords(tokenize(text));
  const ngrams = [...tokens];
  for (let i = 0; i < tokens.length - 1; i++) {
    ngrams.push(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return ngrams;
}

interface TfidfModel {
  vocab: Map<string, number>;
  idf: number[];
}

function fitTfidf(texts: string[], maxFeatures = 600, minDf = 2): TfidfModel {
  const docFreq = new Map<string, number>();
  for (const text of texts) {
    const unique = new Set(extractNgrams(text));
    for (const term of unique) {
      docFreq.set(term, (docFreq.get(term) ?? 0) + 1);
    }
  }
  const sortedTerms = [...docFreq.entries()]
    .filter(([, df]) => df >= minDf)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, maxFeatures);

  const vocab = new Map<string, number>();
  const idf: number[] = [];
  const n = texts.length;
  sortedTerms.forEach(([term, df], idx) => {
    vocab.set(term, idx);
    idf.push(Math.log((n + 1) / (df + 1)) + 1);
  });

  return { vocab, idf };
}

function transformTfidf(text: string, model: TfidfModel): number[] {
  const vec = new Array<number>(model.vocab.size).fill(0);
  const terms = extractNgrams(text);
  if (terms.length === 0) return vec;

  const counts = new Map<number, number>();
  for (const t of terms) {
    const idx = model.vocab.get(t);
    if (idx !== undefined) {
      counts.set(idx, (counts.get(idx) ?? 0) + 1);
    }
  }

  let normSq = 0;
  for (const [idx, count] of counts.entries()) {
    const val = (1 + Math.log(count)) * model.idf[idx];
    vec[idx] = val;
    normSq += val * val;
  }

  const norm = Math.sqrt(normSq);
  if (norm > 0) {
    for (let i = 0; i < vec.length; i++) {
      if (vec[i] !== 0) vec[i] /= norm;
    }
  }
  return vec;
}

function softmax(logits: number[]): number[] {
  const maxLogit = Math.max(...logits);
  const exps = logits.map((v) => Math.exp(v - maxLogit));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / (sum || 1));
}

class MultinomialLogisticRegression {
  private classes: string[];
  private weights: number[][];
  private biases: number[];
  private numFeatures = 0;

  constructor(classes: string[]) {
    this.classes = classes;
    this.weights = [];
    this.biases = new Array(classes.length).fill(0);
  }

  fit(X: number[][], y: string[], epochs = 260, lr = 0.65, l2 = 0.002): void {
    this.numFeatures = X[0]?.length ?? 0;
    const k = this.classes.length;
    this.weights = Array.from({ length: k }, () => new Array<number>(this.numFeatures).fill(0));
    this.biases = new Array<number>(k).fill(0);

    const yIdx = y.map((label) => this.classes.indexOf(label));
    const n = X.length || 1;

    for (let epoch = 0; epoch < epochs; epoch++) {
      const gradW = Array.from({ length: k }, () => new Array<number>(this.numFeatures).fill(0));
      const gradB = new Array<number>(k).fill(0);

      for (let i = 0; i < X.length; i++) {
        const xi = X[i];
        const logits = new Array<number>(k);
        for (let c = 0; c < k; c++) {
          let dot = this.biases[c];
          const wc = this.weights[c];
          for (let f = 0; f < this.numFeatures; f++) {
            if (xi[f] !== 0) dot += wc[f] * xi[f];
          }
          logits[c] = dot;
        }
        const probs = softmax(logits);
        const target = yIdx[i];

        for (let c = 0; c < k; c++) {
          const err = probs[c] - (c === target ? 1 : 0);
          gradB[c] += err;
          const gc = gradW[c];
          for (let f = 0; f < this.numFeatures; f++) {
            if (xi[f] !== 0) gc[f] += err * xi[f];
          }
        }
      }

      for (let c = 0; c < k; c++) {
        this.biases[c] -= lr * (gradB[c] / n);
        for (let f = 0; f < this.numFeatures; f++) {
          const reg = l2 * this.weights[c][f];
          this.weights[c][f] -= lr * (gradW[c][f] / n + reg);
        }
      }
    }
  }

  predictProba(x: number[]): Record<string, number> {
    const logits = this.classes.map((_, c) => {
      let dot = this.biases[c];
      const wc = this.weights[c];
      for (let f = 0; f < this.numFeatures; f++) {
        if (x[f] !== 0) dot += wc[f] * x[f];
      }
      return dot;
    });
    const probs = softmax(logits);
    const out: Record<string, number> = {};
    this.classes.forEach((cls, idx) => {
      out[cls] = probs[idx];
    });
    return out;
  }

  predict(x: number[]): { label: string; confidence: number; probabilities: Record<string, number> } {
    const probabilities = this.predictProba(x);
    let bestLabel = this.classes[0];
    let bestProb = -1;
    for (const cls of this.classes) {
      if (probabilities[cls] > bestProb) {
        bestProb = probabilities[cls];
        bestLabel = cls;
      }
    }
    return { label: bestLabel, confidence: bestProb, probabilities };
  }
}

function computeMetrics(
  modelName: string,
  labels: string[],
  yTrue: string[],
  yPred: string[],
  splitInfo: { total_samples: number; train_samples: number; validation_samples: number; test_samples: number }
): ClassificationMetrics {
  const idxMap = new Map(labels.map((l, i) => [l, i]));
  const k = labels.length;
  const cm = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  let correct = 0;

  for (let i = 0; i < yTrue.length; i++) {
    const ti = idxMap.get(yTrue[i]) ?? 0;
    const pi = idxMap.get(yPred[i]) ?? 0;
    cm[ti][pi] += 1;
    if (ti === pi) correct += 1;
  }

  let precSum = 0;
  let recSum = 0;
  let f1Sum = 0;

  for (let c = 0; c < k; c++) {
    const tp = cm[c][c];
    let fp = 0;
    let fn = 0;
    for (let r = 0; r < k; r++) {
      if (r !== c) {
        fp += cm[r][c];
        fn += cm[c][r];
      }
    }
    const prec = tp + fp > 0 ? tp / (tp + fp) : 0;
    const rec = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = prec + rec > 0 ? (2 * prec * rec) / (prec + rec) : 0;
    precSum += prec;
    recSum += rec;
    f1Sum += f1;
  }

  const total = yTrue.length || 1;
  return {
    model_name: modelName,
    split_info: splitInfo,
    accuracy: Number((correct / total).toFixed(4)),
    precision_macro: Number((precSum / k).toFixed(4)),
    recall_macro: Number((recSum / k).toFixed(4)),
    f1_macro: Number((f1Sum / k).toFixed(4)),
    labels,
    confusion_matrix: cm,
    evaluated_at: new Date().toISOString(),
  };
}

function buildFakeFeatures(
  text: string,
  rating: number,
  sentimentProbs: Record<SentimentLabel, number>,
  reviewerBurst: number,
  duplicateScore: number,
  tfidfVec: number[]
): number[] {
  const raw = text.trim();
  const lenNorm = Math.min(raw.length / 220, 1);
  const words = tokenize(raw);
  const uniqueRatio = words.length > 0 ? new Set(words).size / words.length : 0;
  const exclamCount = (raw.match(/!/g) ?? []).length;
  const exclamRatio = Math.min(exclamCount / 5, 1);
  const letters = raw.replace(/[^a-zA-Z]/g, '');
  const upperCount = (letters.match(/[A-Z]/g) ?? []).length;
  const upperRatio = letters.length > 0 ? upperCount / letters.length : 0;

  const posProb = sentimentProbs.Positive ?? 0;
  const negProb = sentimentProbs.Negative ?? 0;
  const highRatingNegativeText = rating >= 4 && negProb > 0.55 ? 1 : 0;
  const lowRatingPositiveText = rating <= 2 && posProb > 0.55 ? 1 : 0;
  const ratingMismatch = Math.max(highRatingNegativeText, lowRatingPositiveText);
  const burstFeature = Math.min((reviewerBurst - 1) / 3, 1);

  return [
    ...tfidfVec,
    lenNorm * 1.4,
    uniqueRatio * 1.2,
    exclamRatio * 2.2,
    upperRatio * 2.2,
    ratingMismatch * 3.0,
    burstFeature * 2.5,
    duplicateScore * 2.5,
  ];
}

// Contextual Lexicon + Clause Polarity Scoring for ABSA and Lexicon Blending
const POSITIVE_TERMS: Record<string, number> = {
  excellent: 1.8, superb: 1.8, brilliant: 1.7, outstanding: 1.8, great: 1.4,
  good: 1.0, sharp: 1.3, crisp: 1.3, vivid: 1.3, bright: 1.1, fast: 1.3,
  smooth: 1.2, snappy: 1.3, fluid: 1.2, solid: 1.1, sturdy: 1.2, premium: 1.3,
  comfortable: 1.2, reliable: 1.3, accurate: 1.3, impressive: 1.5, awesome: 1.6,
  amazing: 1.6, love: 1.5, rich: 1.1, balanced: 1.1, fair: 0.9, affordable: 1.1,
  prompt: 1.2, neat: 1.0, secure: 1.1, responsive: 1.3, quiet: 1.1, cool: 1.0,
  sleek: 1.1, legible: 1.1, effortless: 1.3, cleanly: 1.1, helpful: 1.3,
  '100%': 0.9, easily: 0.9, razor: 1.0, well: 0.8,
};

const NEGATIVE_TERMS: Record<string, number> = {
  terrible: -1.8, horrible: -1.8, awful: -1.8, worst: -1.9, bad: -1.3,
  poor: -1.4, drains: -1.4, drain: -1.3, quickly: -0.4, blurry: -1.4,
  grainy: -1.3, flickers: -1.5, flicker: -1.5, overpriced: -1.5, steep: -1.1,
  late: -1.2, slow: -1.2, lags: -1.4, lag: -1.4, stutters: -1.4, overheat: -1.6,
  overheats: -1.6, noisy: -1.2, muffled: -1.3, crackles: -1.5, cracked: -1.7,
  dead: -1.8, died: -1.7, cheap: -1.3, plastic: -0.7, unhelpful: -1.5,
  refused: -1.4, disappointing: -1.5, waste: -1.7, unusable: -1.8, broken: -1.7,
  defective: -1.7, drops: -1.2, bulky: -0.9, lack: -1.0, hunts: -0.9,
  dim: -1.0, muddy: -1.3, loose: -1.2, snapped: -1.5, crashes: -1.6,
  garbage: -1.8, junk: -1.8, scam: -1.9, hiss: -1.2, warm: -0.5,
};

const NEGATION_WORDS = new Set(['not', 'no', 'never', 'hardly', 'barely', 'neither', "don't", "doesn't", "didn't", "won't", "can't", "isn't", "wasn't", 'without', 'refuses']);
const INTENSIFIERS = new Set(['very', 'super', 'extremely', 'really', 'completely', 'totally', 'too', 'incredibly']);

const ASPECT_PATTERNS: Record<ProductAspect, RegExp[]> = {
  Camera: [/\bcamera\b/i, /\bphoto(s|graphy)?\b/i, /\bportrait(s)?\b/i, /\blow[- ]light\b/i, /\bautofocus\b/i, /\bsensor\b/i, /\bwebcam\b/i, /\blens\b/i, /\bshutter\b/i, /\bvideo\b/i, /\bzoom\b/i],
  Battery: [/\bbattery\b/i, /\bcharg(e|ing|er)\b/i, /\bstandby\b/i, /\bmah\b/i, /\bpower bank\b/i, /\bendurance\b/i],
  Display: [/\bdisplay\b/i, /\bscreen\b/i, /\boled\b/i, /\bamoled\b/i, /\bbrightness\b/i, /\b120hz\b/i, /\bpixel(s)?\b/i, /\bglare\b/i, /\bbezel(s)?\b/i, /\bcolor accuracy\b/i],
  Price: [/\bprice\b/i, /\bpriced\b/i, /\boverpriced\b/i, /\bvalue\b/i, /\bcost\b/i, /\bexpensive\b/i, /\bsteep\b/i, /\baffordable\b/i, /\bmoney\b/i, /\bbudget\b/i, /\bdeal\b/i],
  Performance: [/\bperformance\b/i, /\bspeed\b/i, /\bmultitasking\b/i, /\blag(s|ging)?\b/i, /\bsnappy\b/i, /\boverheat(s|ing)?\b/i, /\bfan\b/i, /\bthermal\b/i, /\bssd\b/i, /\bbluetooth\b/i, /\bgps\b/i, /\bprocessor\b/i, /\bboot\b/i, /\bstutter(s)?\b/i],
  'Product Quality': [/\bquality\b/i, /\bbuild\b/i, /\baluminum\b/i, /\bhinge\b/i, /\bstrap\b/i, /\bplastic\b/i, /\bmaterial(s)?\b/i, /\bsturdy\b/i, /\bdurable\b/i, /\bkeyboard\b/i, /\btrackpad\b/i, /\bsound\b/i, /\baudio\b/i, /\bearcup\b/i, /\bearpad(s)?\b/i, /\bheadband\b/i],
  Delivery: [/\bdelivery\b/i, /\bship(ping|ped)?\b/i, /\bpackag(e|ing)\b/i, /\barrived\b/i, /\bcourier\b/i, /\btracking\b/i, /\bseal\b/i],
  'Customer Service': [/\bcustomer service\b/i, /\bcustomer support\b/i, /\bsupport\b/i, /\bwarranty\b/i, /\brefund\b/i, /\breplacement\b/i, /\bticket\b/i, /\breply\b/i, /\breplied\b/i, /\bagent(s)?\b/i, /\bseller\b/i],
};

function scoreClausePolarity(clause: string): { score: number; sentiment: SentimentLabel; confidence: number } {
  const words = tokenize(clause);
  let score = 0;

  // Special contextual multi-word phrases
  const lowered = normalizeForVector(clause);
  if (/drains? (fast|quickly|rapidly|within)/.test(lowered)) score -= 1.6;
  if (/lasts? (a full|all day|\d+ hours|\d+ days)/.test(lowered)) score += 1.5;
  if (/takes? \d+ hours to reply|never replied|closed my (support )?ticket|refused a replacement/.test(lowered)) score -= 1.6;
  if (/arrived (two|three|four|\d+) days late|crushed box/.test(lowered)) score -= 1.5;
  if (/arrived on (time|schedule)|one day earlier|only one day/.test(lowered)) score += 1.3;
  if (/nothing extraordinary|gets the job done|works as advertised|neither strong nor weak/.test(lowered)) score += 0.05;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    let termVal = POSITIVE_TERMS[w] ?? NEGATIVE_TERMS[w] ?? 0;
    if (termVal === 0) continue;

    // Look back 1-3 words for negation or intensifiers
    let negated = false;
    let boosted = false;
    for (let j = Math.max(0, i - 3); j < i; j++) {
      if (NEGATION_WORDS.has(words[j])) negated = true;
      if (INTENSIFIERS.has(words[j])) boosted = true;
    }

    if (boosted) termVal *= 1.25;
    if (negated) termVal *= -0.85;
    score += termVal;
  }

  let sentiment: SentimentLabel = 'Neutral';
  if (score >= 0.45) sentiment = 'Positive';
  else if (score <= -0.45) sentiment = 'Negative';

  const confidence = Number(Math.min(0.97, 0.56 + Math.min(Math.abs(score), 3.0) * 0.13).toFixed(3));
  return { score, sentiment, confidence };
}

function splitIntoClauses(text: string): string[] {
  const cleaned = cleanText(text);
  // Split on sentence boundaries, contrast conjunctions, and clause commas/semicolons
  const rough = cleaned
    .split(/(?<=[.!?;])\s+|\s+(?=\b(?:but|however|although|though|yet|while|whereas|otherwise)\b)|,\s+(?=(?:and|but|however|though|while|whereas|yet)\b|[^,]{8,})/i)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

  return rough.length > 0 ? rough : [cleaned];
}

export class ReviewMLEngine {
  private sentimentTfidf!: TfidfModel;
  private sentimentClassifier!: MultinomialLogisticRegression;
  private fakeTfidf!: TfidfModel;
  private fakeClassifier!: MultinomialLogisticRegression;
  private metricsReport!: MLMetricsReport;

  constructor() {
    this.trainAndEvaluate();
  }

  public trainAndEvaluate(): void {
    // Stratified split across (sentiment + authenticity) so Train/Val/Test are balanced with zero leakage
    const buckets = new Map<string, LabelledTrainingRow[]>();
    for (const row of LABELLED_BENCHMARK_CORPUS) {
      const key = `${row.sentiment}__${row.authenticity}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key)!.push(row);
    }

    const trainRows: LabelledTrainingRow[] = [];
    const valRows: LabelledTrainingRow[] = [];
    const testRows: LabelledTrainingRow[] = [];

    let bucketSeed = 42;
    for (const group of buckets.values()) {
      const shuffled = shuffleWithSeed(group, bucketSeed++);
      const trainEnd = Math.max(1, Math.round(shuffled.length * 0.7));
      const valEnd = Math.max(trainEnd + 1, Math.round(shuffled.length * 0.85));
      trainRows.push(...shuffled.slice(0, trainEnd));
      valRows.push(...shuffled.slice(trainEnd, valEnd));
      testRows.push(...shuffled.slice(valEnd));
    }

    const trainShuffled = shuffleWithSeed(trainRows, 101);
    const valShuffled = shuffleWithSeed(valRows, 202);
    const testShuffled = shuffleWithSeed(testRows, 303);

    const splitInfo = {
      total_samples: LABELLED_BENCHMARK_CORPUS.length,
      train_samples: trainShuffled.length,
      validation_samples: valShuffled.length,
      test_samples: testShuffled.length,
    };

    // 1. Fit TF-IDF strictly on TRAIN split (Zero data leakage!)
    this.sentimentTfidf = fitTfidf(trainShuffled.map((r) => r.text), 600, 1);
    const trainSentX = trainShuffled.map((r) => transformTfidf(r.text, this.sentimentTfidf));
    const trainSentY = trainShuffled.map((r) => r.sentiment);

    this.sentimentClassifier = new MultinomialLogisticRegression(['Positive', 'Negative', 'Neutral']);
    this.sentimentClassifier.fit(trainSentX, trainSentY, 340, 0.85, 0.001);

    // Evaluate full hybrid sentiment analyzer on held-out TEST split
    const testSentPred = testShuffled.map((r) => this.analyzeSentiment(r.text).sentiment);
    const sentimentMetrics = computeMetrics(
      'TF-IDF + Multinomial Logistic Regression + Clause Polarity Hybrid',
      ['Positive', 'Negative', 'Neutral'],
      testShuffled.map((r) => r.sentiment),
      testSentPred,
      splitInfo
    );

    // 2. Fit Fake Review Classifier strictly on TRAIN split
    this.fakeTfidf = fitTfidf(trainShuffled.map((r) => r.text), 400, 2);
    const trainFakeX = trainShuffled.map((r) => {
      const sProbs = this.analyzeSentiment(r.text).probabilities;
      const fVec = transformTfidf(r.text, this.fakeTfidf);
      return buildFakeFeatures(r.text, r.rating, sProbs, r.reviewer_burst, r.duplicate_score, fVec);
    });
    const trainFakeY = trainShuffled.map((r) => r.authenticity);

    this.fakeClassifier = new MultinomialLogisticRegression(['Likely genuine', 'Potentially suspicious']);
    this.fakeClassifier.fit(trainFakeX, trainFakeY, 360, 0.8, 0.0015);

    // Evaluate fake review classifier on held-out TEST split
    const testFakePred = testShuffled.map((r) => {
      const sProbs = this.analyzeSentiment(r.text).probabilities;
      const fVec = transformTfidf(r.text, this.fakeTfidf);
      const feat = buildFakeFeatures(r.text, r.rating, sProbs, r.reviewer_burst, r.duplicate_score, fVec);
      return this.fakeClassifier.predict(feat).label;
    });
    const fakeMetrics = computeMetrics(
      'TF-IDF + Metadata Logistic Classifier (Length, Caps, Mismatch, Burst, Similarity)',
      ['Likely genuine', 'Potentially suspicious'],
      testShuffled.map((r) => r.authenticity),
      testFakePred,
      splitInfo
    );

    this.metricsReport = {
      sentiment_model: sentimentMetrics,
      fake_review_model: fakeMetrics,
      absa_note:
        'ABSA performs syntactic clause segmentation along contrast conjunctions (but, however, although, yet) combined with semantic aspect matching and negation-window polarity scoring.',
    };
  }

  public getMetrics(): MLMetricsReport {
    return this.metricsReport;
  }

  public analyzeSentiment(reviewText: string): {
    sentiment: SentimentLabel;
    confidence: number;
    probabilities: Record<SentimentLabel, number>;
  } {
    const vec = transformTfidf(reviewText, this.sentimentTfidf);
    const mlPred = this.sentimentClassifier.predict(vec);
    const clauses = splitIntoClauses(reviewText);
    const clauseScores = clauses.map((c) => scoreClausePolarity(c));

    // Blend TF-IDF Logistic Regression probabilities with syntactic clause polarity
    const posCount = clauseScores.filter((c) => c.sentiment === 'Positive').length;
    const negCount = clauseScores.filter((c) => c.sentiment === 'Negative').length;
    const avgClauseScore = clauseScores.reduce((acc, c) => acc + c.score, 0) / (clauseScores.length || 1);

    const lexProbs: Record<SentimentLabel, number> = {
      Positive: posCount > 0 && negCount === 0 ? 0.78 : avgClauseScore > 0.4 ? 0.65 : 0.18,
      Negative: negCount > 0 && posCount === 0 ? 0.78 : avgClauseScore < -0.4 ? 0.65 : 0.18,
      Neutral: posCount > 0 && negCount > 0 ? 0.62 : Math.abs(avgClauseScore) <= 0.4 ? 0.68 : 0.14,
    };

    const blended: Record<SentimentLabel, number> = {
      Positive: Number((0.55 * (mlPred.probabilities.Positive ?? 0) + 0.45 * lexProbs.Positive).toFixed(4)),
      Negative: Number((0.55 * (mlPred.probabilities.Negative ?? 0) + 0.45 * lexProbs.Negative).toFixed(4)),
      Neutral: Number((0.55 * (mlPred.probabilities.Neutral ?? 0) + 0.45 * lexProbs.Neutral).toFixed(4)),
    };

    const sum = blended.Positive + blended.Negative + blended.Neutral || 1;
    blended.Positive = Number((blended.Positive / sum).toFixed(4));
    blended.Negative = Number((blended.Negative / sum).toFixed(4));
    blended.Neutral = Number((blended.Neutral / sum).toFixed(4));

    let sentiment: SentimentLabel = 'Neutral';
    let confidence = blended.Neutral;
    if (blended.Positive >= blended.Negative && blended.Positive >= blended.Neutral) {
      sentiment = 'Positive';
      confidence = blended.Positive;
    } else if (blended.Negative >= blended.Positive && blended.Negative >= blended.Neutral) {
      sentiment = 'Negative';
      confidence = blended.Negative;
    }

    return {
      sentiment,
      confidence: Number(confidence.toFixed(3)),
      probabilities: blended,
    };
  }

  public analyzeAspects(reviewText: string): AspectSentimentResult[] {
    const clauses = splitIntoClauses(reviewText);
    const aspectMap = new Map<ProductAspect, { scores: number[]; confidences: number[]; clauses: string[] }>();

    for (const clause of clauses) {
      const matchedAspects: ProductAspect[] = [];
      for (const aspect of PRODUCT_ASPECTS) {
        if (ASPECT_PATTERNS[aspect].some((regex) => regex.test(clause))) {
          matchedAspects.push(aspect);
        }
      }

      if (matchedAspects.length === 0) continue;

      const clausePolarity = scoreClausePolarity(clause);
      const mlClause = this.sentimentClassifier.predict(transformTfidf(clause, this.sentimentTfidf));
      const mlDelta = (mlClause.probabilities.Positive ?? 0) - (mlClause.probabilities.Negative ?? 0);
      const combinedScore = clausePolarity.score + mlDelta * 0.7;

      for (const aspect of matchedAspects) {
        if (!aspectMap.has(aspect)) {
          aspectMap.set(aspect, { scores: [], confidences: [], clauses: [] });
        }
        const entry = aspectMap.get(aspect)!;
        entry.scores.push(combinedScore);
        entry.confidences.push(clausePolarity.confidence);
        entry.clauses.push(clause);
      }
    }

    const results: AspectSentimentResult[] = [];
    for (const [aspect, data] of aspectMap.entries()) {
      const avgScore = data.scores.reduce((a, b) => a + b, 0) / data.scores.length;
      const avgConf = data.confidences.reduce((a, b) => a + b, 0) / data.confidences.length;
      let sentiment: SentimentLabel = 'Neutral';
      if (avgScore >= 0.35) sentiment = 'Positive';
      else if (avgScore <= -0.35) sentiment = 'Negative';

      results.push({
        aspect,
        sentiment,
        confidence: Number(avgConf.toFixed(3)),
        evidence_clause: data.clauses.join(' | '),
      });
    }

    return results;
  }

  public detectFakeReview(params: {
    reviewText: string;
    rating: number;
    sentimentResult: { sentiment: SentimentLabel; probabilities: Record<SentimentLabel, number> };
    reviewerBurst?: number;
    maxSimilarity?: number;
    isDuplicate?: boolean;
  }): {
    prediction: AuthenticityLabel;
    suspicious_probability: number;
    confidence: number;
    signals: string[];
  } {
    const {
      reviewText,
      rating,
      sentimentResult,
      reviewerBurst = 1,
      maxSimilarity = 0,
      isDuplicate = false,
    } = params;

    const fVec = transformTfidf(reviewText, this.fakeTfidf);
    const feat = buildFakeFeatures(
      reviewText,
      rating,
      sentimentResult.probabilities,
      reviewerBurst,
      maxSimilarity,
      fVec
    );

    const mlOut = this.fakeClassifier.predict(feat);
    let suspProb = mlOut.probabilities['Potentially suspicious'] ?? 0.2;

    const signals: string[] = [];
    const raw = reviewText.trim();
    const exclamCount = (raw.match(/!/g) ?? []).length;
    const letters = raw.replace(/[^a-zA-Z]/g, '');
    const upperRatio = letters.length > 0 ? (letters.match(/[A-Z]/g) ?? []).length / letters.length : 0;
    const words = tokenize(raw);

    if (isDuplicate || maxSimilarity >= 0.85) {
      suspProb = Math.max(suspProb, 0.88);
      signals.push(`High text similarity (${Math.round(maxSimilarity * 100)}%) with previously recorded review`);
    }

    if (rating >= 4 && sentimentResult.sentiment === 'Negative') {
      suspProb = Math.max(suspProb, 0.84);
      signals.push(`Rating-sentiment mismatch: ${rating}-star rating contradicts negative review text`);
    } else if (rating <= 2 && sentimentResult.sentiment === 'Positive') {
      suspProb = Math.max(suspProb, 0.82);
      signals.push(`Rating-sentiment mismatch: ${rating}-star rating contradicts positive review text`);
    }

    if (reviewerBurst >= 3) {
      suspProb = Math.min(0.97, suspProb + 0.18);
      signals.push(`Elevated reviewer activity: ${reviewerBurst} submissions logged by this Reviewer ID`);
    }

    if (upperRatio > 0.45 && letters.length >= 12) {
      suspProb = Math.min(0.96, suspProb + 0.14);
      signals.push(`Excessive uppercase formatting (${Math.round(upperRatio * 100)}% capitalized characters)`);
    }

    if (exclamCount >= 3) {
      suspProb = Math.min(0.96, suspProb + 0.1);
      signals.push(`Promotional punctuation density (${exclamCount} exclamation marks)`);
    }

    if (/(\bbuy now\b|\bmust buy\b|\b100%\b|\b1000%\b|\bfive stars\b|\btrusted seller\b)/i.test(raw)) {
      suspProb = Math.min(0.97, suspProb + 0.15);
      signals.push('Contains repetitive promotional call-to-action phrases');
    }

    if (words.length <= 5 && signals.length === 0) {
      suspProb = Math.min(0.75, suspProb + 0.12);
      signals.push('Very short generic review with low informational specificity');
    }

    if (signals.length === 0) {
      signals.push('Balanced detail level, consistent star-rating alignment, and unique phrasing');
    }

    const prediction: AuthenticityLabel = suspProb >= 0.52 ? 'Potentially suspicious' : 'Likely genuine';
    const confidence = prediction === 'Potentially suspicious' ? suspProb : 1 - suspProb;

    return {
      prediction,
      suspicious_probability: Number(suspProb.toFixed(3)),
      confidence: Number(Math.max(0.51, confidence).toFixed(3)),
      signals,
    };
  }

  public analyzeReview(params: {
    reviewText: string;
    rating?: number;
    reviewerBurst?: number;
    existingCleanedCorpus?: string[];
  }): ReviewAnalysisOutput {
    const rating = params.rating ?? 4;
    const preprocessing = preprocessReview(params.reviewText, params.existingCleanedCorpus ?? []);
    const sentimentResult = this.analyzeSentiment(params.reviewText);
    const aspects = this.analyzeAspects(params.reviewText);
    const fakeResult = this.detectFakeReview({
      reviewText: params.reviewText,
      rating,
      sentimentResult,
      reviewerBurst: params.reviewerBurst ?? 1,
      maxSimilarity: preprocessing.max_similarity,
      isDuplicate: preprocessing.is_duplicate,
    });

    const aspectSummary =
      aspects.length > 0
        ? aspects.map((a) => `${a.aspect} (${a.sentiment})`).join(', ')
        : 'no specific hardware/service aspect explicitly named';

    const explanation =
      `Predicted ${sentimentResult.sentiment.toLowerCase()} overall sentiment (${Math.round(
        sentimentResult.confidence * 100
      )}% confidence) with detected aspects: ${aspectSummary}. Classified as "${
        fakeResult.prediction
      }" (${Math.round(fakeResult.confidence * 100)}% confidence) based on: ${fakeResult.signals[0]}.`;

    return {
      preprocessing,
      sentiment: sentimentResult.sentiment,
      sentiment_confidence: sentimentResult.confidence,
      sentiment_probabilities: sentimentResult.probabilities,
      aspects,
      fake_prediction: fakeResult.prediction,
      suspicious_probability: fakeResult.suspicious_probability,
      fake_confidence: fakeResult.confidence,
      fake_signals: fakeResult.signals,
      explanation,
      model_mode: 'TF-IDF Logistic Regression + Clause-Level ABSA Pipeline',
    };
  }
}

export const mlEngine = new ReviewMLEngine();
