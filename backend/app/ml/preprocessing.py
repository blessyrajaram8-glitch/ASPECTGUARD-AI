import re
from typing import Dict, List, Set

STOPWORDS: Set[str] = {
    "a", "an", "the", "and", "or", "is", "are", "was", "were", "be", "been", "being",
    "in", "on", "at", "to", "for", "of", "with", "by", "from", "as", "into", "this",
    "that", "these", "those", "it", "its", "i", "me", "my", "we", "our", "you", "your",
    "he", "she", "they", "them", "their", "have", "has", "had", "do", "does", "did",
    "will", "would", "could", "should", "can", "so", "if", "about", "just", "than",
    "then", "there", "here", "when", "where", "which", "who", "what", "all", "also",
    "am", "only", "very", "really", "quite",
}

KEEP_TOKENS: Set[str] = {
    "not", "no", "never", "neither", "nor", "hardly", "barely", "scarcely",
    "without", "but", "however", "although", "though", "yet", "despite",
    "can't", "won't", "don't", "isn't", "didn't", "doesn't", "wasn't",
}


def clean_text(raw: str) -> str:
    if not raw:
        return ""
    text = re.sub(r"https?://\S+", " ", raw)
    text = re.sub(r"[\r\n\t]+", " ", text)
    text = re.sub(r"[^\w\s'.,!?%-]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def normalize_text(raw: str) -> str:
    cleaned = clean_text(raw).lower()
    cleaned = re.sub(r"[.,!?]", " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def tokenize(raw: str) -> List[str]:
    norm = normalize_text(raw)
    return [tok for tok in norm.split(" ") if tok]


def remove_stopwords(tokens: List[str]) -> List[str]:
    return [t for t in tokens if t in KEEP_TOKENS or (t not in STOPWORDS and len(t) > 1)]


def jaccard_similarity(tokens_a: List[str], tokens_b: List[str]) -> float:
    if not tokens_a or not tokens_b:
        return 0.0
    set_a, set_b = set(tokens_a), set(tokens_b)
    union = len(set_a | set_b)
    return len(set_a & set_b) / union if union else 0.0


def preprocess_review(raw_text: str, existing_corpus: List[str] = None) -> Dict:
    existing_corpus = existing_corpus or []
    lowered = normalize_text(raw_text)
    tokens = tokenize(raw_text)
    filtered = remove_stopwords(tokens)

    max_sim = 0.0
    is_dup = False
    for existing in existing_corpus:
        if not existing:
            continue
        if existing == lowered:
            max_sim = 1.0
            is_dup = True
            break
        sim = jaccard_similarity(filtered, remove_stopwords(tokenize(existing)))
        if sim > max_sim:
            max_sim = sim
        if sim >= 0.85:
            is_dup = True

    return {
        "original_text": raw_text,
        "cleaned_text": lowered,
        "tokens": tokens,
        "filtered_tokens": filtered,
        "token_count": len(tokens),
        "char_count": len(raw_text.strip()),
        "is_duplicate": is_dup,
        "max_similarity": round(max_sim, 3),
    }
