import csv
import io
import time
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from database import get_connection, init_db
from matching import compute_normalized_price, evaluate_match_accuracy, run_matching_for_all
from pricing_engine import (
    calc_gross_margin_pct,
    calc_gross_profit,
    calc_min_allowed_price,
    generate_product_recommendation,
)
from seed_data import seed_greenleaf_demo

app = FastAPI(title="Price Pulse API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    init_db()
    conn = get_connection()
    try:
        seed_greenleaf_demo(conn, force=False)
    finally:
        conn.close()


# Also ensure DB is initialized on serverless cold starts (e.g. Vercel)
on_startup()


class ProductIn(BaseModel):
    sku: str
    product_name: str
    category: str
    pack_size: float = 100.0
    unit: str = "g"
    cost_inr: float
    current_price_inr: float
    stock_units: int = 0
    min_margin_pct: float = 20.0


class ProductUpdate(BaseModel):
    product_name: Optional[str] = None
    category: Optional[str] = None
    pack_size: Optional[float] = None
    unit: Optional[str] = None
    cost_inr: Optional[float] = None
    current_price_inr: Optional[float] = None
    stock_units: Optional[int] = None
    min_margin_pct: Optional[float] = None


class MatchDecisionIn(BaseModel):
    status: str  # confirmed | rejected | auto_matched


class RecDecisionIn(BaseModel):
    status: str  # accepted | rejected | pending


class SimulateIn(BaseModel):
    sku: str
    test_price_inr: float
    demand_change_pct: Optional[float] = None


def _build_all_recommendations(conn) -> List[Dict[str, Any]]:
    cur = conn.cursor()
    products = [dict(r) for r in cur.execute("SELECT * FROM products ORDER BY sku").fetchall()]
    sales_all = [dict(r) for r in cur.execute("SELECT * FROM sales_history").fetchall()]
    decisions_rows = cur.execute("SELECT sku, status FROM recommendation_decisions").fetchall()
    decisions = {r["sku"]: r["status"] for r in decisions_rows}

    matches_rows = cur.execute(
        """
        SELECT pm.sku, pm.similarity_score, pm.match_status,
               cl.id as listing_id, cl.competitor, cl.listing_title, cl.pack_size, cl.unit,
               cl.price_inr, cl.in_stock, cl.observed_date, cl.source_type, cl.source_label
        FROM product_matches pm
        JOIN competitor_listings cl ON pm.competitor_listing_id = cl.id
        """
    ).fetchall()

    sales_by_sku: Dict[str, List[Dict[str, Any]]] = {}
    for s in sales_all:
        sales_by_sku.setdefault(s["sku"], []).append(s)

    matches_by_sku: Dict[str, List[Dict[str, Any]]] = {}
    for m in matches_rows:
        m_dict = dict(m)
        matches_by_sku.setdefault(m_dict["sku"], []).append(m_dict)

    recs = []
    for p in products:
        sku = p["sku"]
        rec = generate_product_recommendation(
            p,
            sales_by_sku.get(sku, []),
            matches_by_sku.get(sku, []),
            decisions.get(sku, "pending"),
        )
        recs.append(rec)
    return recs


@app.get("/")
@app.get("/api/health")
def health():
    return {"status": "ok", "service": "Price Pulse API"}


@app.post("/api/demo/reset")
def reset_demo():
    conn = get_connection()
    try:
        res = seed_greenleaf_demo(conn, force=True)
        return {"status": "reset_complete", **res}
    finally:
        conn.close()


@app.get("/api/dashboard")
def get_dashboard():
    conn = get_connection()
    try:
        recs = _build_all_recommendations(conn)
        total_products = len(recs)
        if total_products == 0:
            return {
                "kpis": {
                    "total_products": 0,
                    "avg_gross_margin_pct": 0.0,
                    "products_overpriced": 0,
                    "products_underpriced": 0,
                    "products_needing_attention": 0,
                    "potential_margin_improvement_pts": 0.0,
                    "projected_monthly_profit_gain_inr": 0.0,
                },
                "price_distribution": [],
                "margin_chart": [],
                "competitor_comparison": [],
                "recent_recommendations": [],
                "alerts": [],
                "business_insights": {},
                "success_metrics": {},
            }

        avg_margin = round(sum(r["current_margin_pct"] for r in recs) / total_products, 2)
        expected_avg_margin = round(sum(r["expected_margin_pct"] for r in recs) / total_products, 2)
        margin_improvement = round(expected_avg_margin - avg_margin, 2)

        overpriced = [r for r in recs if r["price_vs_median_pct"] >= 8.0]
        underpriced = [r for r in recs if r["price_vs_median_pct"] <= -7.0]
        needing_attention = [r for r in recs if r["action"] != "MAINTAIN" or r["low_stock"] or not r["guardrail_compliant"]]
        projected_gain = round(sum(r["projected_monthly_profit_delta_inr"] for r in recs if r["action"] != "MAINTAIN"), 2)

        # Price distribution buckets (vs market median)
        below_market = sum(1 for r in recs if r["market_median_inr"] and r["price_vs_median_pct"] <= -7.0)
        competitive = sum(1 for r in recs if r["market_median_inr"] and -7.0 < r["price_vs_median_pct"] < 8.0)
        above_market = sum(1 for r in recs if r["market_median_inr"] and r["price_vs_median_pct"] >= 8.0)
        unmatched = sum(1 for r in recs if not r["market_median_inr"])

        price_distribution = [
            {"bucket": "Underpriced (>7% below)", "count": below_market, "fill": "#0ea5e9"},
            {"bucket": "Competitive Range", "count": competitive, "fill": "#10b981"},
            {"bucket": "Overpriced (>8% above)", "count": above_market, "fill": "#f59e0b"},
        ]
        if unmatched > 0:
            price_distribution.append({"bucket": "Unmatched", "count": unmatched, "fill": "#94a3b8"})

        # Margin by category
        cat_groups: Dict[str, List[Dict[str, Any]]] = {}
        for r in recs:
            cat_groups.setdefault(r["category"], []).append(r)
        margin_chart = [
            {
                "category": cat,
                "current_margin": round(sum(x["current_margin_pct"] for x in items) / len(items), 1),
                "expected_margin": round(sum(x["expected_margin_pct"] for x in items) / len(items), 1),
                "count": len(items),
            }
            for cat, items in sorted(cat_groups.items())
        ]

        # Top 10 products for competitor comparison chart (highest absolute gap vs median)
        with_market = [r for r in recs if r["market_median_inr"] is not None]
        top_gaps = sorted(with_market, key=lambda x: abs(x["price_vs_median_pct"]), reverse=True)[:10]
        competitor_comparison = [
            {
                "sku": r["sku"],
                "name": r["product_name"][:18] + ("…" if len(r["product_name"]) > 18 else ""),
                "your_price": r["current_price_inr"],
                "market_median": r["market_median_inr"],
                "recommended_price": r["recommended_price_inr"],
            }
            for r in top_gaps
        ]

        # Actionable recommendations sorted by projected profit impact
        actionable = sorted(
            [r for r in recs if r["action"] != "MAINTAIN"],
            key=lambda x: abs(x["projected_monthly_profit_delta_inr"]),
            reverse=True,
        )

        # Alerts
        alerts = []
        for r in recs:
            if r["price_vs_median_pct"] >= 12.0 and r["sales_trend_pct"] <= -10.0:
                alerts.append({
                    "sku": r["sku"],
                    "product_name": r["product_name"],
                    "severity": "high",
                    "type": "Overpriced & Falling Sales",
                    "message": f"Priced {r['price_vs_median_pct']:.1f}% above market median with sales down {abs(r['sales_trend_pct']):.1f}%.",
                })
            elif r["price_vs_median_pct"] <= -10.0 and r["sales_trend_pct"] >= 10.0:
                alerts.append({
                    "sku": r["sku"],
                    "product_name": r["product_name"],
                    "severity": "medium",
                    "type": "Margin Leak (Underpriced)",
                    "message": f"Priced {abs(r['price_vs_median_pct']):.1f}% below market median while demand grew +{r['sales_trend_pct']:.1f}%.",
                })
            elif r["low_stock"]:
                alerts.append({
                    "sku": r["sku"],
                    "product_name": r["product_name"],
                    "severity": "warning",
                    "type": "Low Inventory",
                    "message": f"Only {r['stock_units']} units left (avg {r['avg_monthly_units']:.0f}/mo). Avoid discounting.",
                })

        # Business intelligence plain-language insights
        losing_profit = sorted(
            [r for r in recs if r["action"] == "INCREASE"],
            key=lambda x: x["projected_monthly_profit_delta_inr"],
            reverse=True,
        )[:4]
        overpriced_items = sorted(
            [r for r in recs if r["action"] == "DECREASE"],
            key=lambda x: x["price_vs_median_pct"],
            reverse=True,
        )[:4]
        healthy_items = [
            r for r in recs if r["action"] == "MAINTAIN" and r["current_margin_pct"] >= 30.0
        ][:4]
        immediate_attention = alerts[:4]

        # Real calculated success metrics
        match_eval = evaluate_match_accuracy()
        guardrail_ok = sum(1 for r in recs if r["guardrail_compliant"])
        guardrail_pct = round((guardrail_ok / total_products) * 100.0, 1)

        meta_row = conn.execute("SELECT value FROM app_meta WHERE key = 'time_to_first_rec_ms'").fetchone()
        time_ms = float(meta_row["value"]) if meta_row else 120.0

        return {
            "kpis": {
                "total_products": total_products,
                "avg_gross_margin_pct": avg_margin,
                "products_overpriced": len(overpriced),
                "products_underpriced": len(underpriced),
                "products_needing_attention": len(needing_attention),
                "potential_margin_improvement_pts": margin_improvement,
                "projected_monthly_profit_gain_inr": projected_gain,
            },
            "price_distribution": price_distribution,
            "margin_chart": margin_chart,
            "competitor_comparison": competitor_comparison,
            "recent_recommendations": actionable[:6],
            "alerts": alerts[:8],
            "business_insights": {
                "losing_profit": [
                    {"sku": r["sku"], "name": r["product_name"], "summary": f"Raise ₹{r['current_price_inr']:.0f} → ₹{r['recommended_price_inr']:.0f} (+₹{r['projected_monthly_profit_delta_inr']:,.0f}/mo est.)"}
                    for r in losing_profit
                ],
                "overpriced": [
                    {"sku": r["sku"], "name": r["product_name"], "summary": f"₹{r['current_price_inr']:.0f} vs ₹{r['market_median_inr']:.0f} median (sales {r['sales_trend_pct']:+.0f}%)"}
                    for r in overpriced_items
                ],
                "healthy": [
                    {"sku": r["sku"], "name": r["product_name"], "summary": f"{r['current_margin_pct']:.1f}% margin, competitively positioned"}
                    for r in healthy_items
                ],
                "immediate_attention": immediate_attention,
            },
            "success_metrics": {
                "product_match_accuracy_pct": match_eval["accuracy_pct"],
                "benchmark_pairs_evaluated": match_eval["total"],
                "guardrail_compliance_pct": guardrail_pct,
                "simulated_margin_impact_pts": margin_improvement,
                "simulated_monthly_profit_gain_inr": projected_gain,
                "time_to_first_recommendation_sec": round(time_ms / 1000.0, 2),
            },
        }
    finally:
        conn.close()


@app.get("/api/products")
def list_products(search: Optional[str] = None, category: Optional[str] = None):
    conn = get_connection()
    try:
        query = "SELECT * FROM products WHERE 1=1"
        params: List[Any] = []
        if search:
            query += " AND (LOWER(product_name) LIKE ? OR LOWER(sku) LIKE ?)"
            q = f"%{search.lower()}%"
            params.extend([q, q])
        if category and category != "All":
            query += " AND category = ?"
            params.append(category)
        query += " ORDER BY sku"
        products = [dict(r) for r in conn.execute(query, params).fetchall()]

        sales_rows = conn.execute(
            "SELECT sku, SUM(units_sold) as total_units FROM sales_history GROUP BY sku"
        ).fetchall()
        units_map = {r["sku"]: int(r["total_units"]) for r in sales_rows}

        for p in products:
            p["units_sold_3m"] = units_map.get(p["sku"], 0)
            p["gross_profit_inr"] = calc_gross_profit(p["current_price_inr"], p["cost_inr"])
            p["gross_margin_pct"] = calc_gross_margin_pct(p["current_price_inr"], p["cost_inr"])
            p["min_allowed_price_inr"] = calc_min_allowed_price(p["cost_inr"], p["min_margin_pct"])

        return {"products": products}
    finally:
        conn.close()


@app.get("/api/products/{sku}")
def get_product_detail(sku: str):
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM products WHERE sku = ?", (sku,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Product not found")
        product = dict(row)
        sales = [
            dict(r)
            for r in conn.execute(
                "SELECT month, units_sold, price_inr FROM sales_history WHERE sku = ? ORDER BY month",
                (sku,),
            ).fetchall()
        ]
        matches = [
            dict(r)
            for r in conn.execute(
                """
                SELECT pm.id as match_id, pm.similarity_score, pm.match_status,
                       cl.competitor, cl.listing_title, cl.pack_size, cl.unit, cl.price_inr,
                       cl.in_stock, cl.observed_date, cl.source_type, cl.source_label
                FROM product_matches pm
                JOIN competitor_listings cl ON pm.competitor_listing_id = cl.id
                WHERE pm.sku = ?
                """,
                (sku,),
            ).fetchall()
        ]
        for m in matches:
            norm_p, per_100, base_u = compute_normalized_price(
                m["price_inr"], m["pack_size"], m["unit"], product["pack_size"], product["unit"]
            )
            m["normalized_price_inr"] = norm_p
            m["unit_price_per_100"] = per_100
            m["base_unit"] = base_u

        decision_row = conn.execute(
            "SELECT status FROM recommendation_decisions WHERE sku = ?", (sku,)
        ).fetchone()
        rec = generate_product_recommendation(
            product, sales, matches, decision_row["status"] if decision_row else "pending"
        )
        return {"product": product, "sales_history": sales, "competitors": matches, "recommendation": rec}
    finally:
        conn.close()


@app.post("/api/products")
def create_product(payload: ProductIn):
    conn = get_connection()
    try:
        existing = conn.execute("SELECT id FROM products WHERE sku = ?", (payload.sku,)).fetchone()
        if existing:
            raise HTTPException(status_code=400, detail=f"SKU {payload.sku} already exists")
        conn.execute(
            """
            INSERT INTO products (sku, product_name, category, pack_size, unit, cost_inr, current_price_inr, stock_units, min_margin_pct)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.sku.strip(),
                payload.product_name.strip(),
                payload.category.strip(),
                payload.pack_size,
                payload.unit.strip(),
                payload.cost_inr,
                payload.current_price_inr,
                payload.stock_units,
                payload.min_margin_pct,
            ),
        )
        conn.commit()
        run_matching_for_all(conn)
        return {"status": "created", "sku": payload.sku}
    finally:
        conn.close()


@app.put("/api/products/{sku}")
def update_product(sku: str, payload: ProductUpdate):
    conn = get_connection()
    try:
        existing = conn.execute("SELECT * FROM products WHERE sku = ?", (sku,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Product not found")
        cur_data = dict(existing)
        updates = payload.dict(exclude_unset=True)
        for k, v in updates.items():
            cur_data[k] = v

        conn.execute(
            """
            UPDATE products
            SET product_name = ?, category = ?, pack_size = ?, unit = ?,
                cost_inr = ?, current_price_inr = ?, stock_units = ?, min_margin_pct = ?,
                updated_at = datetime('now')
            WHERE sku = ?
            """,
            (
                cur_data["product_name"],
                cur_data["category"],
                cur_data["pack_size"],
                cur_data["unit"],
                cur_data["cost_inr"],
                cur_data["current_price_inr"],
                cur_data["stock_units"],
                cur_data["min_margin_pct"],
                sku,
            ),
        )
        conn.commit()
        run_matching_for_all(conn)
        return {"status": "updated", "sku": sku}
    finally:
        conn.close()


@app.delete("/api/products/{sku}")
def delete_product(sku: str):
    conn = get_connection()
    try:
        res = conn.execute("DELETE FROM products WHERE sku = ?", (sku,))
        conn.commit()
        if res.rowcount == 0:
            raise HTTPException(status_code=404, detail="Product not found")
        return {"status": "deleted", "sku": sku}
    finally:
        conn.close()


@app.post("/api/products/import-csv")
async def import_products_csv(file: UploadFile = File(...)):
    start = time.perf_counter()
    content = await file.read()
    text = content.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))

    conn = get_connection()
    imported = 0
    try:
        for row in reader:
            sku = (row.get("sku") or "").strip()
            name = (row.get("product_name") or row.get("name") or "").strip()
            if not sku or not name:
                continue
            category = (row.get("category") or "General").strip()
            pack_size = float(row.get("pack_size") or 100)
            unit = (row.get("unit") or "g").strip()
            cost = float(row.get("cost_inr") or row.get("cost_price") or 0)
            price = float(row.get("current_price_inr") or row.get("selling_price") or 0)
            stock = int(float(row.get("stock_units") or row.get("stock") or 0))
            min_margin = float(row.get("min_margin_pct") or row.get("min_margin") or 20.0)

            conn.execute(
                """
                INSERT INTO products (sku, product_name, category, pack_size, unit, cost_inr, current_price_inr, stock_units, min_margin_pct)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(sku) DO UPDATE SET
                    product_name = excluded.product_name,
                    category = excluded.category,
                    pack_size = excluded.pack_size,
                    unit = excluded.unit,
                    cost_inr = excluded.cost_inr,
                    current_price_inr = excluded.current_price_inr,
                    stock_units = excluded.stock_units,
                    min_margin_pct = excluded.min_margin_pct,
                    updated_at = datetime('now')
                """,
                (sku, name, category, pack_size, unit, cost, price, stock, min_margin),
            )
            imported += 1

            # Optional inline units_sold column
            if row.get("units_sold"):
                units = int(float(row["units_sold"]))
                conn.execute(
                    """
                    INSERT INTO sales_history (sku, month, units_sold, price_inr)
                    VALUES (?, '2026-11', ?, ?)
                    ON CONFLICT(sku, month) DO UPDATE SET units_sold = excluded.units_sold, price_inr = excluded.price_inr
                    """,
                    (sku, units, price),
                )

        conn.commit()
        matched = run_matching_for_all(conn)
        elapsed_ms = round((time.perf_counter() - start) * 1000, 1)
        conn.execute(
            """
            INSERT INTO app_meta (key, value) VALUES ('time_to_first_rec_ms', ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value
            """,
            (str(elapsed_ms),),
        )
        conn.commit()
        return {"status": "imported", "imported_count": imported, "matched_count": matched}
    finally:
        conn.close()


@app.get("/api/competitors")
def list_competitor_comparisons():
    conn = get_connection()
    try:
        products = [dict(r) for r in conn.execute("SELECT * FROM products ORDER BY sku").fetchall()]
        matches = conn.execute(
            """
            SELECT pm.id as match_id, pm.sku, pm.similarity_score, pm.match_status,
                   cl.id as listing_id, cl.competitor, cl.listing_title, cl.pack_size, cl.unit,
                   cl.price_inr, cl.in_stock, cl.observed_date, cl.source_type, cl.source_label
            FROM product_matches pm
            JOIN competitor_listings cl ON pm.competitor_listing_id = cl.id
            ORDER BY pm.sku, pm.similarity_score DESC
            """
        ).fetchall()

        matches_by_sku: Dict[str, List[Dict[str, Any]]] = {}
        for m in matches:
            md = dict(m)
            matches_by_sku.setdefault(md["sku"], []).append(md)

        comparisons = []
        for p in products:
            sku = p["sku"]
            p_matches = matches_by_sku.get(sku, [])
            enriched_listings = []
            active_norm_prices = []
            for m in p_matches:
                norm_p, per_100, base_u = compute_normalized_price(
                    m["price_inr"], m["pack_size"], m["unit"], p["pack_size"], p["unit"]
                )
                m["normalized_price_inr"] = norm_p
                m["unit_price_per_100"] = per_100
                m["base_unit"] = base_u
                enriched_listings.append(m)
                if m["match_status"] != "rejected":
                    active_norm_prices.append(norm_p)

            if active_norm_prices:
                sorted_p = sorted(active_norm_prices)
                mid = len(sorted_p) // 2
                median_p = sorted_p[mid] if len(sorted_p) % 2 == 1 else round((sorted_p[mid - 1] + sorted_p[mid]) / 2, 2)
                low_p = min(sorted_p)
                high_p = max(sorted_p)
                diff_inr = round(p["current_price_inr"] - median_p, 2)
                diff_pct = round((diff_inr / median_p) * 100, 1) if median_p > 0 else 0.0
            else:
                median_p = low_p = high_p = diff_inr = diff_pct = None

            comparisons.append({
                "sku": sku,
                "product_name": p["product_name"],
                "category": p["category"],
                "pack_size": p["pack_size"],
                "unit": p["unit"],
                "your_price_inr": p["current_price_inr"],
                "market_median_inr": median_p,
                "market_low_inr": low_p,
                "market_high_inr": high_p,
                "price_diff_inr": diff_inr,
                "price_diff_pct": diff_pct,
                "listings": enriched_listings,
            })

        return {"comparisons": comparisons}
    finally:
        conn.close()


@app.post("/api/competitors/import-csv")
async def import_competitors_csv(file: UploadFile = File(...)):
    content = await file.read()
    text = content.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))

    conn = get_connection()
    imported = 0
    try:
        for row in reader:
            comp = (row.get("competitor") or "").strip()
            title = (row.get("listing_title") or "").strip()
            if not comp or not title:
                continue
            pack_size = float(row.get("pack_size") or 100)
            unit = (row.get("unit") or "g").strip()
            price = float(row.get("price_inr") or 0)
            in_stock = 1 if str(row.get("in_stock", "true")).lower() in ("true", "1", "yes") else 0
            obs_date = (row.get("observed_date") or "2026-12-12").strip()
            conn.execute(
                """
                INSERT INTO competitor_listings (competitor, listing_title, pack_size, unit, price_inr, in_stock, observed_date, source_type, source_label)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'csv_upload', 'User Uploaded Competitor CSV')
                """,
                (comp, title, pack_size, unit, price, in_stock, obs_date),
            )
            imported += 1
        conn.commit()
        matched = run_matching_for_all(conn)
        return {"status": "imported", "imported_count": imported, "matched_count": matched}
    finally:
        conn.close()


@app.post("/api/competitors/match/{match_id}")
def update_match_status(match_id: int, payload: MatchDecisionIn):
    if payload.status not in ("confirmed", "rejected", "auto_matched"):
        raise HTTPException(status_code=400, detail="Invalid match status")
    conn = get_connection()
    try:
        res = conn.execute(
            "UPDATE product_matches SET match_status = ?, updated_at = datetime('now') WHERE id = ?",
            (payload.status, match_id),
        )
        conn.commit()
        if res.rowcount == 0:
            raise HTTPException(status_code=404, detail="Match not found")
        return {"status": "updated", "match_id": match_id, "match_status": payload.status}
    finally:
        conn.close()


@app.post("/api/competitors/rematch")
def rematch_all():
    conn = get_connection()
    try:
        count = run_matching_for_all(conn)
        return {"status": "rematched", "matched_count": count}
    finally:
        conn.close()


@app.get("/api/recommendations")
def list_recommendations(action: Optional[str] = None):
    conn = get_connection()
    try:
        recs = _build_all_recommendations(conn)
        if action and action != "ALL":
            recs = [r for r in recs if r["action"] == action]
        return {"recommendations": recs}
    finally:
        conn.close()


@app.post("/api/recommendations/{sku}/decide")
def decide_recommendation(sku: str, payload: RecDecisionIn):
    if payload.status not in ("accepted", "rejected", "pending"):
        raise HTTPException(status_code=400, detail="Invalid decision status")
    conn = get_connection()
    try:
        recs = _build_all_recommendations(conn)
        target = next((r for r in recs if r["sku"] == sku), None)
        if not target:
            raise HTTPException(status_code=404, detail="Product recommendation not found")

        if payload.status == "accepted":
            conn.execute(
                "UPDATE products SET current_price_inr = ?, updated_at = datetime('now') WHERE sku = ?",
                (target["recommended_price_inr"], sku),
            )

        conn.execute(
            """
            INSERT INTO recommendation_decisions (sku, recommended_price, action, status, decided_at)
            VALUES (?, ?, ?, ?, datetime('now'))
            ON CONFLICT(sku) DO UPDATE SET
                recommended_price = excluded.recommended_price,
                action = excluded.action,
                status = excluded.status,
                decided_at = datetime('now')
            """,
            (sku, target["recommended_price_inr"], target["action"], payload.status),
        )
        conn.commit()
        return {"status": payload.status, "sku": sku, "applied_price": target["recommended_price_inr"]}
    finally:
        conn.close()


@app.post("/api/simulate")
def simulate_price(payload: SimulateIn):
    conn = get_connection()
    try:
        row = conn.execute("SELECT * FROM products WHERE sku = ?", (payload.sku,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Product not found")
        p = dict(row)
        sales_rows = conn.execute(
            "SELECT units_sold FROM sales_history WHERE sku = ?", (payload.sku,)
        ).fetchall()
        avg_units = round(sum(r["units_sold"] for r in sales_rows) / len(sales_rows), 1) if sales_rows else 50.0

        cost = float(p["cost_inr"])
        old_price = float(p["current_price_inr"])
        new_price = float(payload.test_price_inr)
        min_allowed = calc_min_allowed_price(cost, float(p["min_margin_pct"]))

        old_profit = calc_gross_profit(old_price, cost)
        new_profit = calc_gross_profit(new_price, cost)
        old_margin = calc_gross_margin_pct(old_price, cost)
        new_margin = calc_gross_margin_pct(new_price, cost)

        if payload.demand_change_pct is not None:
            est_units = max(0.0, avg_units * (1.0 + payload.demand_change_pct / 100.0))
        else:
            pct_price_change = ((new_price - old_price) / old_price) if old_price > 0 else 0.0
            # Simple illustrative elasticity (-1.2)
            est_units = max(0.0, avg_units * (1.0 - 1.2 * pct_price_change))

        old_monthly_profit = round(old_profit * avg_units, 2)
        new_monthly_profit = round(new_profit * est_units, 2)

        return {
            "sku": payload.sku,
            "product_name": p["product_name"],
            "cost_inr": cost,
            "old_price_inr": old_price,
            "test_price_inr": new_price,
            "old_gross_profit_inr": old_profit,
            "new_gross_profit_inr": new_profit,
            "profit_per_unit_diff_inr": round(new_profit - old_profit, 2),
            "old_margin_pct": old_margin,
            "new_margin_pct": new_margin,
            "margin_diff_pts": round(new_margin - old_margin, 2),
            "min_margin_pct": p["min_margin_pct"],
            "min_allowed_price_inr": min_allowed,
            "guardrail_ok": new_price >= min_allowed,
            "avg_monthly_units": avg_units,
            "simulated_monthly_units": round(est_units, 1),
            "old_monthly_profit_inr": old_monthly_profit,
            "simulated_monthly_profit_inr": new_monthly_profit,
            "simulated_monthly_profit_diff_inr": round(new_monthly_profit - old_monthly_profit, 2),
            "note": "Simulation only — projected outcomes depend on actual customer demand.",
        }
    finally:
        conn.close()

