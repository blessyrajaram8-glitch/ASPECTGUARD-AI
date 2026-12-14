# AI-Powered Product Review Analysis Using Aspect-Based Sentiment Analysis and Fake Review Detection

A complete full-stack B.Tech Artificial Intelligence and Data Science final-year project that analyzes customer product reviews at the aspect level (**Camera, Battery, Display, Price, Performance, Product Quality, Delivery, Customer Service**) and detects potentially suspicious or fake reviews using Natural Language Processing and Machine Learning.

---

## Project Architecture

```
├── frontend/                   # Standalone React + Vite + Tailwind + Recharts UI
│   ├── src/
│   │   ├── components/         # Sidebar, ReviewDetailPanel, ModelEvaluationCard, StatusLabels
│   │   ├── pages/              # Home, Dashboard, Upload, Sentiment, ABSA, Fake Detection, Compare, Reports
│   │   ├── services/           # REST API client (api.ts)
│   │   ├── assets/             # Studio product & hero visuals
│   │   └── styles/             # Tailwind CSS v4 styling
│   └── package.json
├── backend/                    # Python FastAPI + Scikit-Learn + Transformers + SQLite
│   ├── app/
│   │   ├── main.py             # FastAPI application entry point
│   │   ├── routes/             # REST endpoints (/api/upload, /api/analyze, /api/dashboard, etc.)
│   │   ├── models/             # Domain dataclasses
│   │   ├── services/           # CSV parsing, ingestion, dashboard aggregation, report export
│   │   ├── ml/                 # Preprocessing, Sentiment (DistilBERT + TF-IDF), ABSA, Fake Review Classifier
│   │   ├── database/           # SQLite schema & connection pooling
│   │   └── schemas/            # Pydantic validation schemas
│   ├── requirements.txt
│   └── .env.example
├── data/
│   ├── sample_reviews.csv      # 36 multi-aspect & suspicious/genuine demonstration reviews
│   └── reviews.db              # Auto-initialized SQLite database
├── reports/                    # Archived CSV / PDF analysis exports
├── server.ts                   # Integrated Express + Vite full-stack runtime (port 3000)
└── src/                        # Root React source mirrored in frontend/src/
```

---

## Machine Learning Pipeline

1. **Data Preprocessing (`preprocessing.py` / `preprocessor.ts`)**
   - URL stripping, character sanitization, lowercasing, tokenization.
   - Negation-aware stopword removal (preserves `not`, `never`, `hardly`, `but`, `however`, `although`).
   - Exact & Jaccard similarity duplicate review detection (`>= 85%` flagged).
2. **Sentiment Analysis (`sentiment_model.py` / `mlEngine.ts`)**
   - Uses a stratified **70% Train / 15% Validation / 15% Test** split on a labelled benchmark corpus with **zero data leakage** (TF-IDF vocabulary fitted strictly on Train).
   - Python backend supports `distilbert-base-uncased-finetuned-sst-2-english` via Hugging Face `transformers` with automatic graceful fallback to Scikit-Learn **TF-IDF + Multinomial Logistic Regression**.
   - Reports real held-out Test Accuracy, Macro Precision, Macro Recall, F1-Score, and Confusion Matrix.
3. **Aspect-Based Sentiment Analysis (`absa_model.py` / `mlEngine.ts`)**
   - Segments multi-opinion sentences along discourse contrast markers (`but`, `however`, `although`, `yet`) and extracts independent sentiments for all 8 aspects with evidence clauses.
4. **Fake Review Detection (`fake_review_model.py` / `mlEngine.ts`)**
   - Combines TF-IDF n-grams with behavioral metadata (review length, lexical diversity, uppercase ratio, exclamation density, rating-sentiment contradiction, duplicate similarity, and reviewer submission burst) using Logistic Regression + Random Forest.
   - Outputs probabilistic screening labels (`Likely genuine` or `Potentially suspicious`) without claiming verified proof of fraud.

---

## Running Frontend and Backend in Separate VS Code Terminals

### Terminal 1 — Python FastAPI Backend (`http://127.0.0.1:8000`)

```bash
cd backend
python -m venv venv

# Windows:
venv\Scripts\activate
# macOS / Linux:
source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Interactive Swagger API documentation will be available at `http://127.0.0.1:8000/docs`.

### Terminal 2 — React Vite Frontend (`http://localhost:5173`)

```bash
cd frontend
npm install
npm run dev
```

Vite automatically proxies all `/api/*` requests to `http://127.0.0.1:8000`.

### Single-Command Preview Mode (Root Workspace, Port 3000)

```bash
npm install
npm run dev
```

---

## REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/upload` | Validate CSV columns, impute missing values, run ML pipeline, save to SQLite |
| `POST` | `/api/analyze` | Analyze a single product review and optionally persist to SQLite |
| `POST` | `/api/sentiment` | Standalone preprocessing and sentiment probability classification |
| `POST` | `/api/aspect-analysis` | Clause-level Aspect-Based Sentiment Analysis across 8 aspects |
| `POST` | `/api/fake-review-detection` | Suspicious review classification with feature signal explanations |
| `GET` | `/api/dashboard` | Aggregated KPIs, distributions, aspect breakdowns, and ML test metrics |
| `GET` | `/api/reviews` | Query and filter stored review records |
| `GET` | `/api/products` | Product catalog with per-aspect sentiment scores |
| `POST` | `/api/compare` | Side-by-side comparison of two products across all aspects |
| `GET` | `/api/report` | Export full analysis report (`?format=csv` or `?format=json`) |
