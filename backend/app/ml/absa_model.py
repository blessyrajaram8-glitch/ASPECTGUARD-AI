import re
from typing import Dict, List

from .preprocessing import normalize_text, tokenize

ASPECT_PATTERNS: Dict[str, List[str]] = {
    "Camera": [r"\bcamera\b", r"\bphoto(s|graphy)?\b", r"\bportrait(s)?\b", r"\blow[- ]light\b", r"\bautofocus\b", r"\bsensor\b", r"\bwebcam\b", r"\blens\b", r"\bshutter\b", r"\bvideo\b", r"\bzoom\b"],
    "Battery": [r"\bbattery\b", r"\bcharg(e|ing|er)\b", r"\bstandby\b", r"\bmah\b", r"\bpower bank\b", r"\bendurance\b"],
    "Display": [r"\bdisplay\b", r"\bscreen\b", r"\boled\b", r"\bamoled\b", r"\bbrightness\b", r"\b120hz\b", r"\bpixel(s)?\b", r"\bglare\b", r"\bbezel(s)?\b"],
    "Price": [r"\bprice\b", r"\bpriced\b", r"\boverpriced\b", r"\bvalue\b", r"\bcost\b", r"\bexpensive\b", r"\bsteep\b", r"\baffordable\b", r"\bmoney\b", r"\bbudget\b"],
    "Performance": [r"\bperformance\b", r"\bspeed\b", r"\bmultitasking\b", r"\blag(s|ging)?\b", r"\bsnappy\b", r"\boverheat(s|ing)?\b", r"\bfan\b", r"\bthermal\b", r"\bssd\b", r"\bbluetooth\b", r"\bgps\b", r"\bstutter(s)?\b"],
    "Product Quality": [r"\bquality\b", r"\bbuild\b", r"\baluminum\b", r"\bhinge\b", r"\bstrap\b", r"\bplastic\b", r"\bmaterial(s)?\b", r"\bsturdy\b", r"\bdurable\b", r"\bkeyboard\b", r"\bsound\b", r"\baudio\b"],
    "Delivery": [r"\bdelivery\b", r"\bship(ping|ped)?\b", r"\bpackag(e|ing)\b", r"\barrived\b", r"\bcourier\b", r"\btracking\b"],
    "Customer Service": [r"\bcustomer service\b", r"\bcustomer support\b", r"\bsupport\b", r"\bwarranty\b", r"\brefund\b", r"\breplacement\b", r"\bticket\b", r"\breply\b", r"\bseller\b"],
}

POS_TERMS = {
    "excellent": 1.8, "superb": 1.8, "brilliant": 1.7, "outstanding": 1.8, "great": 1.4,
    "good": 1.0, "sharp": 1.3, "crisp": 1.3, "vivid": 1.3, "bright": 1.1, "fast": 1.3,
    "smooth": 1.2, "snappy": 1.3, "fluid": 1.2, "solid": 1.1, "sturdy": 1.2, "premium": 1.3,
    "comfortable": 1.2, "reliable": 1.3, "accurate": 1.3, "impressive": 1.5, "awesome": 1.6,
    "amazing": 1.6, "love": 1.5, "rich": 1.1, "balanced": 1.1, "fair": 0.9, "affordable": 1.1,
    "prompt": 1.2, "helpful": 1.3, "quiet": 1.1, "sleek": 1.1,
}

NEG_TERMS = {
    "terrible": -1.8, "horrible": -1.8, "awful": -1.8, "worst": -1.9, "bad": -1.3,
    "poor": -1.4, "drains": -1.4, "drain": -1.3, "blurry": -1.4, "grainy": -1.3,
    "flickers": -1.5, "overpriced": -1.5, "steep": -1.1, "late": -1.2, "slow": -1.2,
    "lags": -1.4, "stutters": -1.4, "overheats": -1.6, "noisy": -1.2, "muffled": -1.3,
    "crackles": -1.5, "cracked": -1.7, "dead": -1.8, "died": -1.7, "cheap": -1.3,
    "unhelpful": -1.5, "refused": -1.4, "disappointing": -1.5, "waste": -1.7,
    "unusable": -1.8, "broken": -1.7, "defective": -1.7, "crashes": -1.6,
}

NEGATIONS = {"not", "no", "never", "hardly", "barely", "neither", "don't", "doesn't", "didn't", "won't", "can't", "without", "refuses"}
INTENSIFIERS = {"very", "super", "extremely", "really", "completely", "totally", "too", "incredibly"}


def split_clauses(text: str) -> List[str]:
    parts = re.split(
        r"(?<=[.!?;])\s+|\s+(?=\b(?:but|however|although|though|yet|while|whereas)\b)|,\s+",
        text.strip(),
        flags=re.IGNORECASE,
    )
    return [p.strip() for p in parts if len(p.strip()) > 2] or [text.strip()]


def score_clause(clause: str) -> float:
    words = tokenize(clause)
    score = 0.0
    lowered = normalize_text(clause)
    if re.search(r"drains?\s+(fast|quickly|rapidly|within)", lowered):
        score -= 1.6
    if re.search(r"lasts?\s+(a full|all day|\d+\s+hours|\d+\s+days)", lowered):
        score += 1.5

    for idx, word in enumerate(words):
        val = POS_TERMS.get(word, NEG_TERMS.get(word, 0.0))
        if val == 0.0:
            continue
        window = words[max(0, idx - 3) : idx]
        if any(w in INTENSIFIERS for w in window):
            val *= 1.25
        if any(w in NEGATIONS for w in window):
            val *= -0.85
        score += val
    return score


class AspectSentimentAnalyzer:
    def analyze(self, review_text: str, sentiment_model=None) -> List[Dict]:
        clauses = split_clauses(review_text)
        buckets: Dict[str, Dict] = {}

        for clause in clauses:
            matched = [
                aspect
                for aspect, patterns in ASPECT_PATTERNS.items()
                if any(re.search(pat, clause, re.IGNORECASE) for pat in patterns)
            ]
            if not matched:
                continue

            clause_score = score_clause(clause)
            if sentiment_model is not None:
                pred = sentiment_model.predict(clause)
                probs = pred["probabilities"]
                clause_score += (probs.get("Positive", 0.0) - probs.get("Negative", 0.0)) * 0.7

            conf = round(min(0.97, 0.56 + min(abs(clause_score), 3.0) * 0.13), 3)
            for aspect in matched:
                entry = buckets.setdefault(aspect, {"scores": [], "confs": [], "clauses": []})
                entry["scores"].append(clause_score)
                entry["confs"].append(conf)
                entry["clauses"].append(clause)

        results: List[Dict] = []
        for aspect, data in buckets.items():
            avg_score = sum(data["scores"]) / len(data["scores"])
            avg_conf = sum(data["confs"]) / len(data["confs"])
            sentiment = "Positive" if avg_score >= 0.35 else ("Negative" if avg_score <= -0.35 else "Neutral")
            results.append(
                {
                    "aspect": aspect,
                    "sentiment": sentiment,
                    "confidence": round(avg_conf, 3),
                    "evidence_clause": " | ".join(data["clauses"]),
                }
            )
        return results
