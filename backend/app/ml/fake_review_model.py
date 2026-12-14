import re
from datetime import datetime, timezone
from typing import Dict, List

import numpy as np
from scipy.sparse import hstack
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score

from .datasets import get_stratified_splits
from .preprocessing import normalize_text, tokenize


class FakeReviewDetector:
    """
    Fake / Suspicious Review Classifier combining:
      - TF-IDF n-grams
      - Text length, lexical diversity, uppercase ratio, exclamation density
      - Rating-sentiment mismatch
      - Reviewer submission burst & duplicate similarity
    Trained using Logistic Regression + Random Forest ensemble strictly on Train split.
    """

    def __init__(self, sentiment_model) -> None:
        self.sentiment_model = sentiment_model
        self.labels = ["Likely genuine", "Potentially suspicious"]
        self.vectorizer = TfidfVectorizer(ngram_range=(1, 2), max_features=600)
        self.lr_model = LogisticRegression(max_iter=1000, C=1.2, random_state=42)
        self.rf_model = RandomForestClassifier(n_estimators=120, random_state=42)
        self.metrics: Dict = {}
        self._train_and_evaluate()

    def _meta_features(
        self, text: str, rating: float, sentiment_probs: Dict[str, float], burst: int, dup_score: float
    ) -> List[float]:
        raw = text.strip()
        len_norm = min(len(raw) / 220.0, 1.0)
        words = tokenize(raw)
        unique_ratio = len(set(words)) / len(words) if words else 0.0
        exclam_ratio = min(raw.count("!") / 5.0, 1.0)
        letters = re.sub(r"[^a-zA-Z]", "", raw)
        upper_ratio = sum(1 for c in letters if c.isupper()) / len(letters) if letters else 0.0

        pos_p = sentiment_probs.get("Positive", 0.0)
        neg_p = sentiment_probs.get("Negative", 0.0)
        mismatch = 1.0 if ((rating >= 4 and neg_p > 0.55) or (rating <= 2 and pos_p > 0.55)) else 0.0
        burst_feat = min((burst - 1) / 3.0, 1.0)
        return [len_norm, unique_ratio, exclam_ratio, upper_ratio, mismatch, burst_feat, dup_score]

    def _build_matrix(self, rows: List[Dict], fit_vec: bool = False):
        texts = [normalize_text(r["text"]) for r in rows]
        tfidf_mat = self.vectorizer.fit_transform(texts) if fit_vec else self.vectorizer.transform(texts)
        meta = []
        for r in rows:
            s_probs = self.sentiment_model.predict(r["text"])["probabilities"]
            meta.append(
                self._meta_features(
                    r["text"], r["rating"], s_probs, r.get("reviewer_burst", 1), r.get("duplicate_score", 0.0)
                )
            )
        return hstack([tfidf_mat, np.array(meta)])

    def _train_and_evaluate(self) -> None:
        train_rows, val_rows, test_rows = get_stratified_splits(seed=42)
        x_train = self._build_matrix(train_rows, fit_vec=True)
        y_train = [r["authenticity"] for r in train_rows]

        self.lr_model.fit(x_train, y_train)
        self.rf_model.fit(x_train, y_train)

        x_test = self._build_matrix(test_rows, fit_vec=False)
        y_test = [r["authenticity"] for r in test_rows]

        lr_probs = self.lr_model.predict_proba(x_test)
        rf_probs = self.rf_model.predict_proba(x_test)
        susp_idx = list(self.lr_model.classes_).index("Potentially suspicious")
        avg_susp = 0.55 * lr_probs[:, susp_idx] + 0.45 * rf_probs[:, susp_idx]
        y_pred = ["Potentially suspicious" if p >= 0.5 else "Likely genuine" for p in avg_susp]

        cm = confusion_matrix(y_test, y_pred, labels=self.labels).tolist()
        self.metrics = {
            "model_name": "Scikit-Learn TF-IDF + Logistic Regression & Random Forest Ensemble",
            "split_info": {
                "total_samples": len(train_rows) + len(val_rows) + len(test_rows),
                "train_samples": len(train_rows),
                "validation_samples": len(val_rows),
                "test_samples": len(test_rows),
            },
            "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
            "precision_macro": round(float(precision_score(y_test, y_pred, average="macro", zero_division=0)), 4),
            "recall_macro": round(float(recall_score(y_test, y_pred, average="macro", zero_division=0)), 4),
            "f1_macro": round(float(f1_score(y_test, y_pred, average="macro", zero_division=0)), 4),
            "labels": self.labels,
            "confusion_matrix": cm,
            "evaluated_at": datetime.now(timezone.utc).isoformat(),
        }

    def predict(
        self,
        review_text: str,
        rating: float,
        sentiment_result: Dict,
        reviewer_burst: int = 1,
        max_similarity: float = 0.0,
        is_duplicate: bool = False,
    ) -> Dict:
        tfidf_vec = self.vectorizer.transform([normalize_text(review_text)])
        meta = np.array(
            [
                self._meta_features(
                    review_text,
                    rating,
                    sentiment_result["probabilities"],
                    reviewer_burst,
                    max_similarity,
                )
            ]
        )
        feat = hstack([tfidf_vec, meta])
        susp_idx = list(self.lr_model.classes_).index("Potentially suspicious")
        susp_prob = float(
            0.55 * self.lr_model.predict_proba(feat)[0][susp_idx]
            + 0.45 * self.rf_model.predict_proba(feat)[0][susp_idx]
        )

        signals: List[str] = []
        raw = review_text.strip()
        if is_duplicate or max_similarity >= 0.85:
            susp_prob = max(susp_prob, 0.88)
            signals.append(f"High text similarity ({round(max_similarity * 100)}%) with previously recorded review")
        if rating >= 4 and sentiment_result["sentiment"] == "Negative":
            susp_prob = max(susp_prob, 0.84)
            signals.append(f"Rating-sentiment mismatch: {rating}-star rating contradicts negative review text")
        elif rating <= 2 and sentiment_result["sentiment"] == "Positive":
            susp_prob = max(susp_prob, 0.82)
            signals.append(f"Rating-sentiment mismatch: {rating}-star rating contradicts positive review text")
        if reviewer_burst >= 3:
            susp_prob = min(0.97, susp_prob + 0.18)
            signals.append(f"Elevated reviewer activity: {reviewer_burst} submissions logged by this Reviewer ID")
        if not signals:
            signals.append("Balanced detail level, consistent star-rating alignment, and unique phrasing")

        prediction = "Potentially suspicious" if susp_prob >= 0.52 else "Likely genuine"
        conf = susp_prob if prediction == "Potentially suspicious" else 1.0 - susp_prob
        return {
            "prediction": prediction,
            "suspicious_probability": round(susp_prob, 3),
            "confidence": round(max(0.51, conf), 3),
            "signals": signals,
        }
