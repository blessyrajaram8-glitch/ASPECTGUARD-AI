from typing import Dict, List, Tuple
from sklearn.model_selection import train_test_split

# Curated, balanced, non-leaking labelled benchmark dataset separate from data/sample_reviews.csv
LABELLED_BENCHMARK_CORPUS: List[Dict] = [
    {"text": "The camera captures crisp night photos and natural skin tones. Battery easily lasts a full day.", "rating": 5, "sentiment": "Positive", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.10},
    {"text": "Bright OLED display stays readable under sunlight and scrolling feels smooth at 120Hz.", "rating": 5, "sentiment": "Positive", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.08},
    {"text": "Solid aluminum build quality and fast shipping. Performance handles video editing without stutter.", "rating": 5, "sentiment": "Positive", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.12},
    {"text": "Great value for the price. Delivery arrived on schedule and customer service answered quickly.", "rating": 4, "sentiment": "Positive", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.09},
    {"text": "Battery charges quickly to eighty percent and standby drain overnight is minimal.", "rating": 5, "sentiment": "Positive", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.11},
    {"text": "Audio clarity is well balanced with clean midrange vocals and comfortable ear cushions.", "rating": 4, "sentiment": "Positive", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.07},
    {"text": "Lightweight chassis makes commuting easy. Display colors look accurate out of the box.", "rating": 5, "sentiment": "Positive", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.14},
    {"text": "Camera stabilization works reliably while walking and autofocus locks rapidly indoors.", "rating": 4, "sentiment": "Positive", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.10},
    {"text": "Excellent keyboard feedback and quiet cooling fans during coding sessions.", "rating": 5, "sentiment": "Positive", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.05},
    {"text": "Packaging protected the screen well and delivery arrived one day earlier than estimated.", "rating": 5, "sentiment": "Positive", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.12},
    {"text": "Reliable Bluetooth pairing and solid hinge quality after two months of daily travel.", "rating": 4, "sentiment": "Positive", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.08},
    {"text": "Customer service replaced a missing cable promptly without hassle. Good overall quality.", "rating": 4, "sentiment": "Positive", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.11},
    {"text": "Battery drains rapidly after three hours of screen time and the back gets uncomfortably warm.", "rating": 1, "sentiment": "Negative", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.11},
    {"text": "Customer service closed my warranty ticket twice without resolving the defective speaker.", "rating": 1, "sentiment": "Negative", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.09},
    {"text": "Display shows noticeable green tint at low brightness and touch response lags occasionally.", "rating": 2, "sentiment": "Negative", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.10},
    {"text": "Overpriced for plastic build quality that started creaking within the first two weeks.", "rating": 2, "sentiment": "Negative", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.13},
    {"text": "Delivery arrived four days late in a crushed box and the charger plug was bent.", "rating": 1, "sentiment": "Negative", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.08},
    {"text": "Camera photos look muddy indoors and shutter lag misses moving subjects.", "rating": 2, "sentiment": "Negative", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.11},
    {"text": "Performance stutters badly whenever multiple browser tabs are open and fan noise is loud.", "rating": 2, "sentiment": "Negative", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.12},
    {"text": "Microphone picks up constant background hiss and Bluetooth connection drops during walks.", "rating": 1, "sentiment": "Negative", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.09},
    {"text": "Awful battery degradation after one month and replacement parts are unavailable.", "rating": 1, "sentiment": "Negative", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.10},
    {"text": "The strap latch snapped during normal wear and support refused a replacement.", "rating": 1, "sentiment": "Negative", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.07},
    {"text": "Screen resolution looks grainy for reading small text and viewing angles wash out quickly.", "rating": 2, "sentiment": "Negative", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.10},
    {"text": "Terrible thermal throttling drops frame rates after ten minutes of gaming.", "rating": 2, "sentiment": "Negative", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.08},
    {"text": "Camera quality is decent in daylight, though battery life is average and price feels fair.", "rating": 3, "sentiment": "Neutral", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.10},
    {"text": "Works as advertised for everyday office tasks. Nothing groundbreaking about the display.", "rating": 3, "sentiment": "Neutral", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.08},
    {"text": "Delivery arrived on time and packaging was fine. Performance is adequate for light browsing.", "rating": 3, "sentiment": "Neutral", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.11},
    {"text": "Build quality is sturdy enough for the price bracket, though the charger cable is short.", "rating": 3, "sentiment": "Neutral", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.09},
    {"text": "Acceptable sound clarity for podcasts; bass is neither strong nor weak.", "rating": 3, "sentiment": "Neutral", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.07},
    {"text": "The camera takes passable photos and battery lasts until evening with light usage.", "rating": 3, "sentiment": "Neutral", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.12},
    {"text": "Standard display brightness indoors, slightly dim outdoors, overall an average upgrade.", "rating": 3, "sentiment": "Neutral", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.08},
    {"text": "Customer service responded within two days and resolved the invoice request cleanly.", "rating": 3, "sentiment": "Neutral", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.06},
    {"text": "Good performance for basic spreadsheets, but webcam sharpness is mediocre.", "rating": 3, "sentiment": "Neutral", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.10},
    {"text": "Fits comfortably on the wrist and tracks steps reasonably well; battery is standard.", "rating": 3, "sentiment": "Neutral", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.09},
    {"text": "Mixed feelings: display colors look great yet battery drains faster than previous model.", "rating": 3, "sentiment": "Neutral", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.11},
    {"text": "Product quality matches the mid-tier price; no major complaints or surprises so far.", "rating": 3, "sentiment": "Neutral", "authenticity": "Likely genuine", "reviewer_burst": 1, "duplicate_score": 0.09},
    {"text": "BEST PRODUCT EVER BUY NOW 100% AMAZING MUST BUY FIVE STARS PERFECT EVERYTHING!!!", "rating": 5, "sentiment": "Positive", "authenticity": "Potentially suspicious", "reviewer_burst": 4, "duplicate_score": 0.96},
    {"text": "AMAZING AWESOME BEST SELLER HIGHLY RECOMMEND BUY TODAY NO REGRETS!!", "rating": 5, "sentiment": "Positive", "authenticity": "Potentially suspicious", "reviewer_burst": 3, "duplicate_score": 0.91},
    {"text": "Great product!! Five stars!! Best camera best battery best price buy immediately!!", "rating": 5, "sentiment": "Positive", "authenticity": "Potentially suspicious", "reviewer_burst": 4, "duplicate_score": 0.94},
    {"text": "1000% PERFECT WORK GREAT BEST QUALITY BUY NOW TRUSTED SELLER!!!", "rating": 5, "sentiment": "Positive", "authenticity": "Potentially suspicious", "reviewer_burst": 5, "duplicate_score": 0.89},
    {"text": "Terrible broken garbage completely unusable out of the box, worst money spent.", "rating": 5, "sentiment": "Negative", "authenticity": "Potentially suspicious", "reviewer_burst": 1, "duplicate_score": 0.15},
    {"text": "Screen arrived cracked and battery refuses to charge past twenty percent. Awful device.", "rating": 5, "sentiment": "Negative", "authenticity": "Potentially suspicious", "reviewer_burst": 1, "duplicate_score": 0.12},
    {"text": "Excellent camera, super fast performance, and gorgeous display. Truly love using it.", "rating": 1, "sentiment": "Positive", "authenticity": "Potentially suspicious", "reviewer_burst": 1, "duplicate_score": 0.14},
    {"text": "Super nice super good super best value super recommend to all friends buy now!", "rating": 5, "sentiment": "Positive", "authenticity": "Potentially suspicious", "reviewer_burst": 3, "duplicate_score": 0.86},
    {"text": "Wow incredible miracle device changed my life overnight 10/10 buy ten units!!", "rating": 5, "sentiment": "Positive", "authenticity": "Potentially suspicious", "reviewer_burst": 4, "duplicate_score": 0.88},
    {"text": "Horrible defective junk stopped working on day one, customer service never responded.", "rating": 5, "sentiment": "Negative", "authenticity": "Potentially suspicious", "reviewer_burst": 2, "duplicate_score": 0.18},
    {"text": "Awesome!! Five stars!! Super quality!! Fast delivery!! Buy now!!", "rating": 5, "sentiment": "Positive", "authenticity": "Potentially suspicious", "reviewer_burst": 4, "duplicate_score": 0.90},
    {"text": "Fantastic build quality and brilliant OLED screen, best investment this year.", "rating": 1, "sentiment": "Positive", "authenticity": "Potentially suspicious", "reviewer_burst": 1, "duplicate_score": 0.11},
]


def get_stratified_splits(seed: int = 42) -> Tuple[List[Dict], List[Dict], List[Dict]]:
    """Split benchmark corpus into 70% Train, 15% Validation, 15% Test without data leakage."""
    strat_labels = [f"{r['sentiment']}_{r['authenticity']}" for r in LABELLED_BENCHMARK_CORPUS]
    try:
        train_rows, temp_rows = train_test_split(
            LABELLED_BENCHMARK_CORPUS,
            test_size=0.30,
            random_state=seed,
            stratify=strat_labels,
        )
        temp_strat = [f"{r['sentiment']}_{r['authenticity']}" for r in temp_rows]
        val_rows, test_rows = train_test_split(
            temp_rows,
            test_size=0.50,
            random_state=seed,
            stratify=temp_strat,
        )
    except ValueError:
        train_rows, temp_rows = train_test_split(
            LABELLED_BENCHMARK_CORPUS, test_size=0.30, random_state=seed
        )
        val_rows, test_rows = train_test_split(temp_rows, test_size=0.50, random_state=seed)
    return train_rows, val_rows, test_rows
