import csv
import io
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional

import pandas as pd

from ..database.db import get_connection
from ..ml.absa_model import AspectSentimentAnalyzer
from ..ml.fake_review_model import FakeReviewDetector
from ..ml.preprocessing import preprocess_review
from ..ml.sentiment_model import SentimentAnalyzer

PRODUCT_ASPECTS = [
    "Camera",
    "Battery",
    "Display",
    "Price",
    "Performance",
    "Product Quality",
    "Delivery",
    "Customer Service",
]


class ReviewAnalysisService:
    def __init__(self) -> None:
        self.sentiment_model = SentimentAnalyzer()
        self.absa_model = AspectSentimentAnalyzer()
        self.fake_detector = FakeReviewDetector(self.sentiment_model)

    def get_ml_metrics(self) -> Dict:
        return {
            "sentiment_model": self.sentiment_model.metrics,
            "fake_review_model": self.fake_detector.metrics,
            "absa_note": (
                "ABSA performs clause-level segmentation along contrast markers combined with "
                "semantic aspect extraction and negation-window polarity scoring."
            ),
        }

    def analyze_single_text(
        self,
        review_text: str,
        rating: float = 4.0,
        reviewer_burst: int = 1,
        existing_corpus: Optional[List[str]] = None,
    ) -> Dict:
        prep = preprocess_review(review_text, existing_corpus or [])
        sent = self.sentiment_model.predict(review_text)
        aspects = self.absa_model.analyze(review_text, self.sentiment_model)
        fake = self.fake_detector.predict(
            review_text=review_text,
            rating=rating,
            sentiment_result=sent,
            reviewer_burst=reviewer_burst,
            max_similarity=prep["max_similarity"],
            is_duplicate=prep["is_duplicate"],
        )

        aspect_summary = (
            ", ".join(f"{a['aspect']} ({a['sentiment']})" for a in aspects)
            if aspects
            else "no explicit hardware or service aspect named"
        )
        explanation = (
            f"Predicted {sent['sentiment'].lower()} overall sentiment ({round(sent['confidence'] * 100)}% confidence) "
            f"with detected aspects: {aspect_summary}. Classified as \"{fake['prediction']}\" "
            f"({round(fake['confidence'] * 100)}% confidence) based on: {fake['signals'][0]}."
        )
        return {
            "preprocessing": prep,
            "sentiment": sent["sentiment"],
            "sentiment_confidence": sent["confidence"],
            "sentiment_probabilities": sent["probabilities"],
            "aspects": aspects,
            "fake_prediction": fake["prediction"],
            "suspicious_probability": fake["suspicious_probability"],
            "fake_confidence": fake["confidence"],
            "fake_signals": fake["signals"],
            "explanation": explanation,
            "model_mode": sent["model_mode"],
        }

    def parse_csv_content(self, csv_content: str, default_category: str = "Consumer Electronics") -> Dict:
        df = pd.read_csv(io.StringIO(csv_content))
        df.columns = [c.strip() for c in df.columns]
        lower_map = {c.lower().replace(" ", "_"): c for c in df.columns}

        text_col = next(
            (lower_map[k] for k in ["review_text", "review", "text", "comment"] if k in lower_map),
            None,
        )
        if not text_col:
            raise ValueError("Missing required 'Review_Text' column in uploaded CSV.")

        rows: List[Dict] = []
        skipped = 0
        imputed = 0

        for idx, row in df.iterrows():
            raw_text = str(row.get(text_col, "") or "").strip()
            if not raw_text or raw_text.lower() == "nan":
                skipped += 1
                continue

            prod_name = str(row.get(lower_map.get("product_name", ""), "") or "").strip()
            prod_id = str(row.get(lower_map.get("product_id", ""), "") or "").strip()
            cat = str(row.get(lower_map.get("category", ""), "") or "").strip()
            rating_val = row.get(lower_map.get("rating", ""), 3.0)
            rev_date = str(row.get(lower_map.get("review_date", ""), "") or "").strip()
            rev_id = str(row.get(lower_map.get("reviewer_id", ""), "") or "").strip()

            if not prod_name or prod_name.lower() == "nan":
                prod_name = f"Product {prod_id}" if prod_id and prod_id.lower() != "nan" else "Unspecified Product"
                imputed += 1
            if not prod_id or prod_id.lower() == "nan":
                prod_id = f"PROD-{idx + 1}"
                imputed += 1
            if not cat or cat.lower() == "nan":
                cat = default_category
                imputed += 1
            try:
                rating = float(rating_val)
                if not (1.0 <= rating <= 5.0):
                    rating = 3.0
                    imputed += 1
            except (TypeError, ValueError):
                rating = 3.0
                imputed += 1
            if not rev_date or rev_date.lower() == "nan":
                rev_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
                imputed += 1
            if not rev_id or rev_id.lower() == "nan":
                rev_id = f"ANON-{idx + 1}"
                imputed += 1

            rows.append(
                {
                    "product_id": prod_id,
                    "product_name": prod_name,
                    "category": cat,
                    "review_text": raw_text,
                    "rating": round(rating, 1),
                    "review_date": rev_date,
                    "reviewer_id": rev_id,
                }
            )

        if not rows:
            raise ValueError("No valid reviews found in CSV file.")

        return {
            "rows": rows,
            "total_raw_rows": len(df),
            "skipped_empty_rows": skipped,
            "missing_values_imputed": imputed,
        }

    def ingest_rows(
        self,
        dataset_name: str,
        category: str,
        rows: List[Dict],
        skipped_rows: int = 0,
        imputed_fields: int = 0,
        is_demo: bool = False,
        replace_demo: bool = False,
    ) -> Dict:
        conn = get_connection()
        try:
            if replace_demo:
                conn.execute("DELETE FROM reviews WHERE is_demo = 1")
                conn.execute("DELETE FROM datasets WHERE is_demo = 1")

            existing_texts = [
                r["cleaned_text"] for r in conn.execute("SELECT cleaned_text FROM reviews").fetchall()
            ]
            burst_map = {
                r["reviewer_id"]: r["cnt"]
                for r in conn.execute(
                    "SELECT reviewer_id, COUNT(*) as cnt FROM reviews GROUP BY reviewer_id"
                ).fetchall()
            }
            for row in rows:
                rid = row["reviewer_id"]
                if not rid.startswith("ANON-"):
                    burst_map[rid] = burst_map.get(rid, 0) + 1

            cur = conn.execute(
                "INSERT INTO datasets (name, category, row_count, skipped_rows, imputed_fields, is_demo) VALUES (?, ?, ?, ?, ?, ?)",
                (dataset_name, category, len(rows), skipped_rows, imputed_fields, 1 if is_demo else 0),
            )
            dataset_id = cur.lastrowid

            inserted_ids = []
            for row in rows:
                conn.execute(
                    """
                    INSERT INTO products (product_id, product_name, category)
                    VALUES (?, ?, ?)
                    ON CONFLICT(product_id) DO UPDATE SET
                        product_name = excluded.product_name,
                        category = excluded.category
                    """,
                    (row["product_id"], row["product_name"], row["category"]),
                )
                analysis = self.analyze_single_text(
                    review_text=row["review_text"],
                    rating=row["rating"],
                    reviewer_burst=burst_map.get(row["reviewer_id"], 1),
                    existing_corpus=existing_texts,
                )
                existing_texts.append(analysis["preprocessing"]["cleaned_text"])

                r_cur = conn.execute(
                    """
                    INSERT INTO reviews (
                        dataset_id, product_id, product_name, category, reviewer_id, review_date,
                        rating, review_text, cleaned_text, sentiment, sentiment_confidence,
                        aspects_json, fake_prediction, fake_confidence, suspicious_probability,
                        fake_signals_json, explanation, is_duplicate, is_demo
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        dataset_id,
                        row["product_id"],
                        row["product_name"],
                        row["category"],
                        row["reviewer_id"],
                        row["review_date"],
                        row["rating"],
                        row["review_text"],
                        analysis["preprocessing"]["cleaned_text"],
                        analysis["sentiment"],
                        analysis["sentiment_confidence"],
                        json.dumps(analysis["aspects"]),
                        analysis["fake_prediction"],
                        analysis["fake_confidence"],
                        analysis["suspicious_probability"],
                        json.dumps(analysis["fake_signals"]),
                        analysis["explanation"],
                        1 if analysis["preprocessing"]["is_duplicate"] else 0,
                        1 if is_demo else 0,
                    ),
                )
                review_id = r_cur.lastrowid
                inserted_ids.append(review_id)
                for asp in analysis["aspects"]:
                    conn.execute(
                        "INSERT INTO aspect_analyses (review_id, product_id, aspect, sentiment, confidence, evidence_clause) VALUES (?, ?, ?, ?, ?, ?)",
                        (
                            review_id,
                            row["product_id"],
                            asp["aspect"],
                            asp["sentiment"],
                            asp["confidence"],
                            asp["evidence_clause"],
                        ),
                    )
            conn.commit()
            return {"dataset_id": dataset_id, "inserted_count": len(inserted_ids)}
        finally:
            conn.close()

    def seed_demo_if_empty(self) -> None:
        conn = get_connection()
        try:
            cnt = conn.execute("SELECT COUNT(*) as cnt FROM reviews").fetchone()["cnt"]
        finally:
            conn.close()
        if cnt == 0:
            csv_path = Path(__file__).resolve().parents[3] / "data" / "sample_reviews.csv"
            if csv_path.exists():
                parsed = self.parse_csv_content(csv_path.read_text(encoding="utf-8"))
                self.ingest_rows(
                    dataset_name="Sample Demonstration Dataset (sample_reviews.csv)",
                    category="Consumer Electronics",
                    rows=parsed["rows"],
                    skipped_rows=parsed["skipped_empty_rows"],
                    imputed_fields=parsed["missing_values_imputed"],
                    is_demo=True,
                )

    def _format_row(self, row) -> Dict:
        return {
            "id": row["id"],
            "dataset_id": row["dataset_id"],
            "product_id": row["product_id"],
            "product_name": row["product_name"],
            "category": row["category"],
            "reviewer_id": row["reviewer_id"],
            "review_date": row["review_date"],
            "rating": row["rating"],
            "review_text": row["review_text"],
            "cleaned_text": row["cleaned_text"],
            "sentiment": row["sentiment"],
            "sentiment_confidence": row["sentiment_confidence"],
            "aspects": json.loads(row["aspects_json"] or "[]"),
            "fake_prediction": row["fake_prediction"],
            "fake_confidence": row["fake_confidence"],
            "suspicious_probability": row["suspicious_probability"],
            "fake_signals": json.loads(row["fake_signals_json"] or "[]"),
            "explanation": row["explanation"],
            "is_duplicate": bool(row["is_duplicate"]),
            "is_demo": bool(row["is_demo"]),
            "created_at": row["created_at"],
        }

    def query_reviews(
        self,
        search: Optional[str] = None,
        product_id: Optional[str] = None,
        sentiment: Optional[str] = None,
        authenticity: Optional[str] = None,
        aspect: Optional[str] = None,
    ) -> List[Dict]:
        clauses = []
        params: List = []
        if product_id and product_id != "all":
            clauses.append("product_id = ?")
            params.append(product_id)
        if sentiment and sentiment != "all":
            clauses.append("sentiment = ?")
            params.append(sentiment)
        if authenticity and authenticity != "all":
            clauses.append("fake_prediction = ?")
            params.append(authenticity)
        if search and search.strip():
            q = f"%{search.strip().lower()}%"
            clauses.append("(LOWER(review_text) LIKE ? OR LOWER(product_name) LIKE ? OR LOWER(reviewer_id) LIKE ?)")
            params.extend([q, q, q])

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        conn = get_connection()
        try:
            rows = conn.execute(f"SELECT * FROM reviews {where_sql} ORDER BY id DESC", params).fetchall()
            records = [self._format_row(r) for r in rows]
        finally:
            conn.close()

        if aspect and aspect != "all":
            records = [r for r in records if any(a["aspect"] == aspect for a in r["aspects"])]
        return records

    def get_products_summary(self) -> List[Dict]:
        conn = get_connection()
        try:
            prods = conn.execute("SELECT * FROM products ORDER BY product_name ASC").fetchall()
        finally:
            conn.close()

        out = []
        for p in prods:
            revs = self.query_reviews(product_id=p["product_id"])
            total = len(revs)
            pos = sum(1 for r in revs if r["sentiment"] == "Positive")
            neg = sum(1 for r in revs if r["sentiment"] == "Negative")
            neu = sum(1 for r in revs if r["sentiment"] == "Neutral")
            susp = sum(1 for r in revs if r["fake_prediction"] == "Potentially suspicious")
            avg_rating = round(sum(r["rating"] for r in revs) / total, 2) if total else 0.0

            aspect_stats = {
                asp: {"positive": 0, "negative": 0, "neutral": 0, "total": 0, "score": 0}
                for asp in PRODUCT_ASPECTS
            }
            for r in revs:
                for a in r["aspects"]:
                    st = aspect_stats.get(a["aspect"])
                    if st:
                        st["total"] += 1
                        st[a["sentiment"].lower()] += 1
            for asp, st in aspect_stats.items():
                if st["total"] > 0:
                    st["score"] = round(((st["positive"] + st["neutral"] * 0.5) / st["total"]) * 100)

            out.append(
                {
                    "product_id": p["product_id"],
                    "product_name": p["product_name"],
                    "category": p["category"],
                    "total_reviews": total,
                    "avg_rating": avg_rating,
                    "positive_count": pos,
                    "negative_count": neg,
                    "neutral_count": neu,
                    "suspicious_count": susp,
                    "genuine_count": total - susp,
                    "overall_positive_pct": round((pos / total) * 100) if total else 0,
                    "suspicious_pct": round((susp / total) * 100) if total else 0,
                    "aspect_stats": aspect_stats,
                }
            )
        return out

    def get_dashboard(self, product_id: Optional[str] = None) -> Dict:
        revs = self.query_reviews(product_id=product_id)
        total = len(revs)
        pos = sum(1 for r in revs if r["sentiment"] == "Positive")
        neg = sum(1 for r in revs if r["sentiment"] == "Negative")
        neu = sum(1 for r in revs if r["sentiment"] == "Neutral")
        susp = sum(1 for r in revs if r["fake_prediction"] == "Potentially suspicious")
        gen = total - susp
        demo_cnt = sum(1 for r in revs if r["is_demo"])

        aspect_breakdown = []
        for asp in PRODUCT_ASPECTS:
            ap = sum(1 for r in revs for a in r["aspects"] if a["aspect"] == asp and a["sentiment"] == "Positive")
            an = sum(1 for r in revs for a in r["aspects"] if a["aspect"] == asp and a["sentiment"] == "Negative")
            au = sum(1 for r in revs for a in r["aspects"] if a["aspect"] == asp and a["sentiment"] == "Neutral")
            at = ap + an + au
            aspect_breakdown.append(
                {
                    "aspect": asp,
                    "positive": ap,
                    "negative": an,
                    "neutral": au,
                    "total": at,
                    "approval_rate": round((ap / at) * 100) if at else 0,
                }
            )

        with_mentions = [a for a in aspect_breakdown if a["total"] > 0]
        most_appreciated = sorted(with_mentions, key=lambda x: (-x["positive"], -x["approval_rate"]))[:3]
        most_criticized = sorted(with_mentions, key=lambda x: (-x["negative"], x["approval_rate"]))[:3]

        rating_dist = []
        for star in range(1, 6):
            matches = [r for r in revs if round(r["rating"]) == star]
            rating_dist.append(
                {
                    "rating": f"{star} Star",
                    "stars": star,
                    "count": len(matches),
                    "genuine": sum(1 for r in matches if r["fake_prediction"] == "Likely genuine"),
                    "suspicious": sum(1 for r in matches if r["fake_prediction"] == "Potentially suspicious"),
                }
            )

        conn = get_connection()
        try:
            datasets = [dict(d) for d in conn.execute("SELECT * FROM datasets ORDER BY id DESC LIMIT 10").fetchall()]
        finally:
            conn.close()

        return {
            "summary": {
                "total_reviews": total,
                "positive_reviews": pos,
                "negative_reviews": neg,
                "neutral_reviews": neu,
                "suspicious_reviews": susp,
                "genuine_reviews": gen,
                "avg_rating": round(sum(r["rating"] for r in revs) / total, 2) if total else 0,
                "has_demo_data": demo_cnt > 0,
                "demo_count": demo_cnt,
                "user_uploaded_count": total - demo_cnt,
            },
            "sentiment_distribution": [
                {"name": "Positive", "value": pos},
                {"name": "Neutral", "value": neu},
                {"name": "Negative", "value": neg},
            ],
            "authenticity_distribution": [
                {"name": "Likely genuine", "value": gen},
                {"name": "Potentially suspicious", "value": susp},
            ],
            "aspect_breakdown": aspect_breakdown,
            "most_appreciated_aspects": most_appreciated,
            "most_criticized_aspects": most_criticized,
            "rating_distribution": rating_dist,
            "datasets": datasets,
            "ml_metrics": self.get_ml_metrics(),
        }

    def export_csv(self, product_id: Optional[str] = None) -> str:
        revs = self.query_reviews(product_id=product_id)
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(
            [
                "ID", "Product_ID", "Product_Name", "Category", "Reviewer_ID", "Review_Date",
                "Rating", "Sentiment", "Sentiment_Confidence", "Detected_Aspects",
                "Authenticity_Prediction", "Fake_Confidence", "Is_Duplicate", "Explanation", "Review_Text",
            ]
        )
        for r in revs:
            writer.writerow(
                [
                    r["id"], r["product_id"], r["product_name"], r["category"], r["reviewer_id"],
                    r["review_date"], r["rating"], r["sentiment"], r["sentiment_confidence"],
                    "; ".join(f"{a['aspect']}:{a['sentiment']}" for a in r["aspects"]),
                    r["fake_prediction"], r["fake_confidence"], "Yes" if r["is_duplicate"] else "No",
                    r["explanation"], r["review_text"],
                ]
            )
        return buf.getvalue()
