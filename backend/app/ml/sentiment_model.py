import os
from datetime import datetime, timezone
from typing import Dict, List

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score

from .datasets import get_stratified_splits
from .preprocessing import normalize_text


class SentimentAnalyzer:
    """
    Contextual Sentiment Analyzer supporting:
      1. Optional DistilBERT / BERT transformer pipeline (when ENABLE_TRANSFORMER_BERT=true and model downloads succeed).
      2. Automatic lightweight fallback to Scikit-Learn TF-IDF + Multinomial Logistic Regression trained strictly on Train split.
    """

    def __init__(self) -> None:
        self.labels = ["Positive", "Negative", "Neutral"]
        self.vectorizer = TfidfVectorizer(ngram_range=(1, 2), max_features=1200)
        self.classifier = LogisticRegression(max_iter=1000, C=1.5, random_state=42)
        self.transformer_pipeline = None
        self.mode = "Scikit-Learn TF-IDF + Logistic Regression"
        self.metrics: Dict = {}
        self._train_and_evaluate()
        self._try_load_transformer()

    def _try_load_transformer(self) -> None:
        if os.getenv("ENABLE_TRANSFORMER_BERT", "false").lower() != "true":
            return
        try:
            from transformers import pipeline  # type: ignore

            model_name = os.getenv(
                "BERT_MODEL_NAME", "distilbert-base-uncased-finetuned-sst-2-english"
            )
            self.transformer_pipeline = pipeline(
                "sentiment-analysis", model=model_name, truncation=True
            )
            self.mode = f"Pretrained Transformer ({model_name}) + TF-IDF Ensemble"
        except Exception:
            # Graceful offline/resource-constrained fallback
            self.transformer_pipeline = None

    def _train_and_evaluate(self) -> None:
        train_rows, val_rows, test_rows = get_stratified_splits(seed=42)
        x_train = self.vectorizer.fit_transform([normalize_text(r["text"]) for r in train_rows])
        y_train = [r["sentiment"] for r in train_rows]
        self.classifier.fit(x_train, y_train)

        x_test = self.vectorizer.transform([normalize_text(r["text"]) for r in test_rows])
        y_test = [r["sentiment"] for r in test_rows]
        y_pred = self.classifier.predict(x_test)

        cm = confusion_matrix(y_test, y_pred, labels=self.labels).tolist()
        self.metrics = {
            "model_name": self.mode,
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

    def predict(self, review_text: str) -> Dict:
        vec = self.vectorizer.transform([normalize_text(review_text)])
        probs_arr = self.classifier.predict_proba(vec)[0]
        class_probs = {cls: float(prob) for cls, prob in zip(self.classifier.classes_, probs_arr)}

        if self.transformer_pipeline is not None:
            try:
                res = self.transformer_pipeline(review_text[:512])[0]
                label = res["label"].upper()
                score = float(res["score"])
                if "POS" in label and score > 0.72:
                    class_probs["Positive"] = round(0.5 * class_probs.get("Positive", 0.33) + 0.5 * score, 4)
                elif "NEG" in label and score > 0.72:
                    class_probs["Negative"] = round(0.5 * class_probs.get("Negative", 0.33) + 0.5 * score, 4)
            except Exception:
                pass

        total = sum(class_probs.values()) or 1.0
        probs = {k: round(class_probs.get(k, 0.0) / total, 4) for k in self.labels}
        best_label = max(probs, key=lambda k: probs[k])
        return {
            "sentiment": best_label,
            "confidence": round(probs[best_label], 3),
            "probabilities": probs,
            "model_mode": self.mode,
        }
