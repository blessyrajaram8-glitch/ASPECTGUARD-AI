from typing import Optional
from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile

from ..database.db import get_connection
from ..ml.preprocessing import preprocess_review
from ..schemas.review_schema import (
    AnalyzeRequest,
    AspectRequest,
    CompareRequest,
    CsvUploadJsonRequest,
    FakeDetectionRequest,
    SentimentRequest,
)
from ..services.review_service import PRODUCT_ASPECTS, ReviewAnalysisService

router = APIRouter(prefix="/api", tags=["Review Analysis"])
service = ReviewAnalysisService()


@router.get("/health")
def health_check():
    return {"status": "ok", "database": "sqlite", "ml_ready": True}


@router.post("/upload")
async def upload_csv(
    file: Optional[UploadFile] = File(default=None),
    dataset_name: str = Form(default="Uploaded CSV Dataset"),
    category: str = Form(default="Consumer Electronics"),
    replace_demo: bool = Form(default=True),
    json_payload: Optional[CsvUploadJsonRequest] = None,
):
    try:
        if file is not None:
            raw_bytes = await file.read()
            csv_text = raw_bytes.decode("utf-8", errors="replace")
            ds_name = file.filename or dataset_name
            cat = category
            rep_demo = replace_demo
        elif json_payload is not None:
            csv_text = json_payload.csv_content
            ds_name = json_payload.dataset_name
            cat = json_payload.category
            rep_demo = json_payload.replace_demo
        else:
            raise HTTPException(status_code=400, detail="Provide either multipart CSV file or JSON csv_content.")

        parsed = service.parse_csv_content(csv_text, default_category=cat)
        res = service.ingest_rows(
            dataset_name=ds_name,
            category=cat,
            rows=parsed["rows"],
            skipped_rows=parsed["skipped_empty_rows"],
            imputed_fields=parsed["missing_values_imputed"],
            is_demo=False,
            replace_demo=rep_demo,
        )
        return {
            "message": f"Successfully validated and analyzed {res['inserted_count']} reviews.",
            "dataset_id": res["dataset_id"],
            "analyzed_count": res["inserted_count"],
            "skipped_empty_rows": parsed["skipped_empty_rows"],
            "missing_values_imputed": parsed["missing_values_imputed"],
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/analyze")
def analyze_review(payload: AnalyzeRequest):
    pid = payload.product_id or f"PROD-{''.join(c for c in payload.product_name.upper() if c.isalnum())[:6] or 'CUSTOM'}"
    if payload.save:
        service.ingest_rows(
            dataset_name="Single Review Analysis Entry",
            category=payload.category,
            rows=[
                {
                    "product_id": pid,
                    "product_name": payload.product_name,
                    "category": payload.category,
                    "review_text": payload.review_text,
                    "rating": payload.rating,
                    "review_date": payload.review_date or "2026-12-14",
                    "reviewer_id": payload.reviewer_id,
                }
            ],
            is_demo=False,
        )
    analysis = service.analyze_single_text(payload.review_text, rating=payload.rating)
    return {"saved": payload.save, "analysis": analysis}


@router.post("/sentiment")
def sentiment_only(payload: SentimentRequest):
    prep = preprocess_review(payload.review_text)
    pred = service.sentiment_model.predict(payload.review_text)
    return {"preprocessing": prep, **pred}


@router.post("/aspect-analysis")
def aspect_analysis_only(payload: AspectRequest):
    aspects = service.absa_model.analyze(payload.review_text, service.sentiment_model)
    return {"review_text": payload.review_text, "aspects": aspects}


@router.post("/fake-review-detection")
def fake_review_only(payload: FakeDetectionRequest):
    prep = preprocess_review(payload.review_text)
    sent = service.sentiment_model.predict(payload.review_text)
    fake = service.fake_detector.predict(
        review_text=payload.review_text,
        rating=payload.rating,
        sentiment_result=sent,
        reviewer_burst=payload.reviewer_burst,
        max_similarity=prep["max_similarity"],
        is_duplicate=prep["is_duplicate"],
    )
    return {
        "review_text": payload.review_text,
        "rating": payload.rating,
        "predicted_sentiment": sent["sentiment"],
        "is_duplicate": prep["is_duplicate"],
        "max_similarity": prep["max_similarity"],
        **fake,
    }


@router.get("/dashboard")
def get_dashboard(product_id: Optional[str] = None):
    return service.get_dashboard(product_id=product_id)


@router.get("/reviews")
def get_reviews(
    search: Optional[str] = None,
    product_id: Optional[str] = None,
    sentiment: Optional[str] = None,
    authenticity: Optional[str] = None,
    aspect: Optional[str] = None,
):
    items = service.query_reviews(
        search=search,
        product_id=product_id,
        sentiment=sentiment,
        authenticity=authenticity,
        aspect=aspect,
    )
    return {"count": len(items), "reviews": items}


@router.get("/products")
def get_products():
    return {"products": service.get_products_summary()}


@router.post("/compare")
def compare_products(payload: CompareRequest):
    products = service.get_products_summary()
    prod_a = next((p for p in products if p["product_id"] == payload.product_a_id), None)
    prod_b = next((p for p in products if p["product_id"] == payload.product_b_id), None)
    if not prod_a or not prod_b:
        raise HTTPException(status_code=404, detail="Select two valid products to compare.")

    aspect_comparison = [
        {
            "aspect": asp,
            "productA_score": prod_a["aspect_stats"][asp]["score"],
            "productA_mentions": prod_a["aspect_stats"][asp]["total"],
            "productB_score": prod_b["aspect_stats"][asp]["score"],
            "productB_mentions": prod_b["aspect_stats"][asp]["total"],
        }
        for asp in PRODUCT_ASPECTS
    ]
    return {"product_a": prod_a, "product_b": prod_b, "aspect_comparison": aspect_comparison}


@router.get("/report")
def export_report(format: str = "json", product_id: Optional[str] = None):
    if format.lower() == "csv":
        csv_data = service.export_csv(product_id=product_id)
        return Response(
            content=csv_data,
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="aspectguard_review_analysis_report.csv"'},
        )
    dash = service.get_dashboard(product_id=product_id)
    revs = service.query_reviews(product_id=product_id)
    return {
        "summary": dash["summary"],
        "aspect_breakdown": dash["aspect_breakdown"],
        "ml_metrics": dash["ml_metrics"],
        "reviews": revs,
    }


@router.get("/ml-metrics")
def ml_metrics():
    return service.get_ml_metrics()


@router.delete("/reviews/reset")
def reset_reviews():
    conn = get_connection()
    try:
        conn.executescript("DELETE FROM aspect_analyses; DELETE FROM reviews; DELETE FROM datasets; DELETE FROM products;")
        conn.commit()
    finally:
        conn.close()
    return {"message": "All stored review records cleared."}
