from dataclasses import dataclass
from typing import List


@dataclass
class AspectItem:
    aspect: str
    sentiment: str
    confidence: float
    evidence_clause: str


@dataclass
class AnalyzedReview:
    product_id: str
    product_name: str
    category: str
    reviewer_id: str
    review_date: str
    rating: float
    review_text: str
    cleaned_text: str
    sentiment: str
    sentiment_confidence: float
    aspects: List[AspectItem]
    fake_prediction: str
    fake_confidence: float
    suspicious_probability: float
    fake_signals: List[str]
    explanation: str
    is_duplicate: bool
    is_demo: bool = False
