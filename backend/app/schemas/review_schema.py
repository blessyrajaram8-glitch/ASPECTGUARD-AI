from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class AspectSentimentSchema(BaseModel):
    aspect: str
    sentiment: str
    confidence: float
    evidence_clause: str


class AnalyzeRequest(BaseModel):
    product_id: Optional[str] = None
    product_name: str = "Custom Evaluated Product"
    category: str = "Consumer Electronics"
    rating: float = Field(default=4.0, ge=1.0, le=5.0)
    reviewer_id: str = "USER-DIRECT"
    review_date: Optional[str] = None
    review_text: str = Field(..., min_length=1)
    save: bool = True


class SentimentRequest(BaseModel):
    review_text: str = Field(..., min_length=1)


class AspectRequest(BaseModel):
    review_text: str = Field(..., min_length=1)


class FakeDetectionRequest(BaseModel):
    review_text: str = Field(..., min_length=1)
    rating: float = Field(default=5.0, ge=1.0, le=5.0)
    reviewer_burst: int = Field(default=1, ge=1)


class CompareRequest(BaseModel):
    product_a_id: str
    product_b_id: str


class CsvUploadJsonRequest(BaseModel):
    csv_content: str
    dataset_name: str = "Uploaded CSV Dataset"
    category: str = "Consumer Electronics"
    replace_demo: bool = True
