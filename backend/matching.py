import re
from difflib import SequenceMatcher
from typing import Dict, List, Tuple

SYNONYMS = {
    "haldi": "turmeric",
    "gud": "jaggery",
    "peanut": "groundnut",
    "badam": "almond",
    "almonds": "almond",
    "kaju": "cashew",
    "cashews": "cashew",
    "akhrot": "walnut",
    "walnuts": "walnut",
    "elaichi": "cardamom",
    "jeera": "cumin",
    "chana": "chickpea",
    "besan": "chickpea flour",
    "atta": "whole wheat flour",
    "raisins": "raisin",
    "kishmish": "raisin",
    "dates": "date",
    "khajoor": "date",
    "flaxseed": "flax seed",
    "flaxseeds": "flax seed",
    "chiaseeds": "chia seed",
    "chia": "chia seed",
    "ragi": "finger millet",
    "jowar": "sorghum",
    "bajra": "pearl millet",
    "moong": "mung",
    "masoor": "red lentil",
    "toor": "pigeon pea",
    "arhar": "pigeon pea",
    "desi": "cow",
    "gir": "cow",
    "wild": "forest",
    "raw": "unprocessed",
    "unpolished": "organic",
    "chemical": "",
    "free": "",
    "pouch": "",
    "pack": "",
    "bottle": "",
    "jar": "",
    "premium": "",
    "natural": "",
    "pure": "",
    "wood": "cold",
}

UNIT_TO_BASE = {
    "g": ("g", 1.0),
    "gm": ("g", 1.0),
    "gms": ("g", 1.0),
    "gram": ("g", 1.0),
    "grams": ("g", 1.0),
    "kg": ("g", 1000.0),
    "kgs": ("g", 1000.0),
    "ml": ("ml", 1.0),
    "l": ("ml", 1000.0),
    "lt": ("ml", 1000.0),
    "ltr": ("ml", 1000.0),
    "litre": ("ml", 1000.0),
    "liter": ("ml", 1000.0),
    "pcs": ("pcs", 1.0),
    "pc": ("pcs", 1.0),
    "unit": ("pcs", 1.0),
    "units": ("pcs", 1.0),
}


def to_base_quantity(pack_size: float, unit: str) -> Tuple[str, float]:
    u = (unit or "g").strip().lower()
    base_unit, factor = UNIT_TO_BASE.get(u, (u, 1.0))
    return base_unit, max(pack_size, 0.0001) * factor


def compute_normalized_price(
    competitor_price: float,
    comp_pack_size: float,
    comp_unit: str,
    product_pack_size: float,
    product_unit: str,
) -> Tuple[float, float, str]:
    """
    Returns (normalized_price_for_product_pack, unit_price_per_100_base, base_unit).
    If units are incompatible (e.g. g vs ml), falls back to direct price comparison.
    """
    p_base, p_qty = to_base_quantity(product_pack_size, product_unit)
    c_base, c_qty = to_base_quantity(comp_pack_size, comp_unit)

    if p_base == c_base and c_qty > 0:
        per_base = competitor_price / c_qty
        normalized_for_pack = round(per_base * p_qty, 2)
        per_100 = round(per_base * (100.0 if p_base in ("g", "ml") else 1.0), 2)
        return normalized_for_pack, per_100, p_base

    return round(competitor_price, 2), round(competitor_price, 2), c_base


def normalize_title(title: str) -> str:
    text = title.lower()
    # Remove pack size patterns like 500g, 1 kg, 250 ml, 1L
    text = re.sub(r"\b\d+(\.\d+)?\s*(kg|kgs|g|gm|gms|ml|l|lt|ltr|litre|liter|pcs|pc)\b", " ", text)
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    tokens = []
    for tok in text.split():
        mapped = SYNONYMS.get(tok, tok)
        if mapped:
            tokens.extend(mapped.split())
    # Deduplicate while preserving order
    seen = set()
    cleaned = []
    for t in tokens:
        if t not in seen:
            seen.add(t)
            cleaned.append(t)
    return " ".join(cleaned)


def compute_similarity(product_name: str, listing_title: str) -> float:
    norm_p = normalize_title(product_name)
    norm_l = normalize_title(listing_title)
    if not norm_p or not norm_l:
        return 0.0

    tokens_p = set(norm_p.split())
    tokens_l = set(norm_l.split())

    # Remove generic filler 'organic' for core product identity check, but keep slight boost
    core_p = tokens_p - {"organic"}
    core_l = tokens_l - {"organic"}
    if not core_p:
        core_p = tokens_p
    if not core_l:
        core_l = tokens_l

    intersection = core_p & core_l
    union = core_p | core_l
    jaccard = len(intersection) / len(union) if union else 0.0

    # Recall of product core tokens inside listing
    recall = len(intersection) / len(core_p) if core_p else 0.0

    seq_ratio = SequenceMatcher(None, " ".join(sorted(core_p)), " ".join(sorted(core_l))).ratio()

    score = (0.45 * jaccard + 0.35 * recall + 0.20 * seq_ratio) * 100.0
    return round(min(score, 100.0), 1)


def run_matching_for_all(conn, threshold: float = 52.0) -> int:
    cur = conn.cursor()
    products = cur.execute("SELECT sku, product_name, pack_size, unit FROM products").fetchall()
    listings = cur.execute("SELECT id, listing_title, pack_size, unit FROM competitor_listings").fetchall()

    # Preserve manual confirmations/rejections
    existing = {}
    for row in cur.execute("SELECT sku, competitor_listing_id, match_status FROM product_matches").fetchall():
        existing[(row["sku"], row["competitor_listing_id"])] = row["match_status"]

    matched_count = 0
    for l in listings:
        l_base, _ = to_base_quantity(l["pack_size"], l["unit"])
        best_sku = None
        best_score = 0.0
        for p in products:
            p_base, _ = to_base_quantity(p["pack_size"], p["unit"])
            if p_base != l_base:
                continue
            score = compute_similarity(p["product_name"], l["listing_title"])
            if score > best_score:
                best_score = score
                best_sku = p["sku"]

        if best_sku and best_score >= threshold:
            status = existing.get((best_sku, l["id"]), "auto_matched")
            cur.execute(
                """
                INSERT INTO product_matches (sku, competitor_listing_id, similarity_score, match_status, updated_at)
                VALUES (?, ?, ?, ?, datetime('now'))
                ON CONFLICT(sku, competitor_listing_id) DO UPDATE SET
                    similarity_score = excluded.similarity_score,
                    updated_at = datetime('now')
                """,
                (best_sku, l["id"], best_score, status),
            )
            matched_count += 1

    conn.commit()
    return matched_count


# 30 hand-labeled ground-truth pairs for evaluating real product-matching accuracy
BENCHMARK_PAIRS: List[Tuple[str, str, bool]] = [
    ("Organic Turmeric Powder", "Organic Haldi (Turmeric) Powder 200g", True),
    ("Organic Turmeric Powder", "Turmeric Powder Organic 100g", True),
    ("Organic Jaggery Powder", "Desi Gud Powder (Organic) 1000g", True),
    ("Cold Pressed Groundnut Oil", "Cold Pressed Peanut Oil 500ml", True),
    ("Cold Pressed Groundnut Oil", "Wood Pressed Groundnut Oil 1L", True),
    ("Organic Moong Dal", "Organic Green Moong Dal Split 1kg", True),
    ("Raw Forest Honey", "Wild Forest Honey Raw 250g", True),
    ("Organic Brown Rice", "Brown Rice Unpolished 5000g", True),
    ("A2 Cow Ghee", "A2 Gir Cow Ghee 250ml", True),
    ("Organic Rolled Oats", "Rolled Oats Organic 500g", True),
    ("California Almonds", "Organic Badam (Almonds) 500g", True),
    ("Whole Cashews W320", "Organic Kaju Whole 250g", True),
    ("Kashmiri Walnuts", "Akhrot Walnut Kernels 250g", True),
    ("Organic Chia Seeds", "Raw Chia Seeds 250g", True),
    ("Organic Flax Seeds", "Roasted Flaxseed 500g", True),
    ("Organic Besan (Chickpea Flour)", "Chana Besan Flour 500g", True),
    ("Whole Wheat Chakki Atta", "Organic Whole Wheat Atta 5kg", True),
    ("Green Cardamom", "Organic Elaichi Green Cardamom 50g", True),
    ("Organic Cumin Seeds", "Jeera Cumin Whole 200g", True),
    ("Organic Toor Dal", "Unpolished Arhar Toor Dal 1kg", True),
    ("Organic Masoor Dal", "Red Lentil Masoor Dal 1kg", True),
    ("Organic Ragi Flour", "Finger Millet Ragi Flour 500g", True),
    ("Organic Black Raisins", "Seedless Kishmish Raisins 250g", True),
    ("Medjool Dates", "Organic Khajoor Dates 500g", True),
    ("Organic Green Tea", "Himalayan Green Tea Leaves 100g", True),
    # Negative pairs (should NOT match above threshold)
    ("Organic Turmeric Powder", "Organic Cumin Seeds 200g", False),
    ("Raw Forest Honey", "Organic Jaggery Powder 500g", False),
    ("A2 Cow Ghee", "Cold Pressed Groundnut Oil 1L", False),
    ("Organic Rolled Oats", "Organic Brown Rice 1kg", False),
    ("California Almonds", "Whole Cashews W320 250g", False),
]


def evaluate_match_accuracy(threshold: float = 52.0) -> Dict[str, float]:
    correct = 0
    for prod_name, listing_title, expected_match in BENCHMARK_PAIRS:
        score = compute_similarity(prod_name, listing_title)
        predicted = score >= threshold
        if predicted == expected_match:
            correct += 1
    total = len(BENCHMARK_PAIRS)
    accuracy = round((correct / total) * 100.0, 1) if total else 0.0
    return {"correct": correct, "total": total, "accuracy_pct": accuracy}

