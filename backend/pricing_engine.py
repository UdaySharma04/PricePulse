import statistics
from typing import Any, Dict, List, Optional
from matching import compute_normalized_price


def calc_gross_profit(selling_price: float, cost_price: float) -> float:
    return round(selling_price - cost_price, 2)


def calc_gross_margin_pct(selling_price: float, cost_price: float) -> float:
    if selling_price <= 0:
        return 0.0
    return round(((selling_price - cost_price) / selling_price) * 100.0, 2)


def calc_min_allowed_price(cost_price: float, min_margin_pct: float) -> float:
    margin_frac = min(max(min_margin_pct, 0.0), 95.0) / 100.0
    if margin_frac >= 1.0:
        return round(cost_price * 20.0, 2)
    return round(cost_price / (1.0 - margin_frac), 2)


def generate_product_recommendation(
    product: Dict[str, Any],
    sales_rows: List[Dict[str, Any]],
    matched_competitors: List[Dict[str, Any]],
    decision_status: str = "pending",
) -> Dict[str, Any]:
    sku = product["sku"]
    name = product["product_name"]
    cost = float(product["cost_inr"])
    current_price = float(product["current_price_inr"])
    stock_units = int(product["stock_units"])
    min_margin_pct = float(product["min_margin_pct"])

    current_profit = calc_gross_profit(current_price, cost)
    current_margin = calc_gross_margin_pct(current_price, cost)
    min_allowed_price = calc_min_allowed_price(cost, min_margin_pct)

    # Sales history analysis (sorted chronologically)
    sorted_sales = sorted(sales_rows, key=lambda r: r["month"])
    total_units_3m = sum(int(r["units_sold"]) for r in sorted_sales)
    avg_monthly_units = round(total_units_3m / len(sorted_sales), 1) if sorted_sales else 0.0
    latest_units = int(sorted_sales[-1]["units_sold"]) if sorted_sales else 0
    earliest_units = int(sorted_sales[0]["units_sold"]) if sorted_sales else 0

    if earliest_units > 0 and len(sorted_sales) >= 2:
        sales_trend_pct = round(((latest_units - earliest_units) / earliest_units) * 100.0, 1)
    else:
        sales_trend_pct = 0.0

    # Normalize competitor prices to merchant's pack size
    norm_prices: List[float] = []
    for comp in matched_competitors:
        if comp.get("match_status") == "rejected":
            continue
        norm_p, _, _ = compute_normalized_price(
            float(comp["price_inr"]),
            float(comp["pack_size"]),
            str(comp["unit"]),
            float(product["pack_size"]),
            str(product["unit"]),
        )
        norm_prices.append(norm_p)

    has_market_data = len(norm_prices) > 0
    market_min = round(min(norm_prices), 2) if has_market_data else None
    market_median = round(statistics.median(norm_prices), 2) if has_market_data else None
    market_max = round(max(norm_prices), 2) if has_market_data else None

    price_vs_median_pct = (
        round(((current_price - market_median) / market_median) * 100.0, 1)
        if market_median and market_median > 0
        else 0.0
    )

    low_stock = stock_units < max(25, avg_monthly_units * 0.5)

    # Intelligent Decision Logic
    action = "MAINTAIN"
    recommended_price = current_price
    confidence = "Medium"
    reason = ""
    positioning_advice = ""
    alert_type: Optional[str] = None

    if not has_market_data:
        if current_margin < min_margin_pct:
            action = "INCREASE"
            recommended_price = round(min_allowed_price, 0)
            confidence = "Medium"
            reason = (
                f"No comparable competitor listings matched yet, but your current margin ({current_margin:.1f}%) "
                f"is below your minimum acceptable margin ({min_margin_pct:.1f}%). Raising to ₹{recommended_price:.0f} restores guardrail compliance."
            )
            positioning_advice = "Confirm competitor matches to unlock market-based positioning."
            alert_type = "low_margin"
        else:
            action = "MAINTAIN"
            recommended_price = current_price
            confidence = "Low"
            reason = (
                f"No confirmed competitor matches found yet. Current margin is healthy at {current_margin:.1f}%, "
                f"so maintaining ₹{current_price:.0f} is safest until market listings are matched."
            )
            positioning_advice = "Add or confirm competitor listings in Competitor Intelligence."
    else:
        # 1. Underpriced vs market median
        if price_vs_median_pct <= -7.0:
            if sales_trend_pct >= -3.0 or current_margin < 32.0:
                action = "INCREASE"
                # Move 70% of the way toward 97% of market median, capped at +18% to avoid price shock
                target = current_price + 0.7 * ((market_median * 0.97) - current_price)
                target = min(target, current_price * 1.18)
                recommended_price = float(round(max(target, min_allowed_price)))
                if recommended_price <= current_price:
                    recommended_price = float(round(min(market_median * 0.97, current_price * 1.08)))
                confidence = "High" if (len(norm_prices) >= 2 and sales_trend_pct >= 5.0) else "Medium"
                reason = (
                    f"Your price (₹{current_price:.0f}) is {abs(price_vs_median_pct):.1f}% below the market median (₹{market_median:.0f}) "
                    f"while 3-month demand is {'growing (+' + str(sales_trend_pct) + '%)' if sales_trend_pct > 0 else 'steady'}. "
                    f"Raising to ₹{recommended_price:.0f} captures lost profit while staying competitive below the median."
                )
                positioning_advice = "Value-leader opportunity: you have room to raise prices without losing customers."
                alert_type = "underpriced"
            else:
                action = "MAINTAIN"
                recommended_price = current_price
                confidence = "Medium"
                reason = (
                    f"Priced {abs(price_vs_median_pct):.1f}% below market median (₹{market_median:.0f}), "
                    f"but recent sales declined ({sales_trend_pct:.1f}%). Hold at ₹{current_price:.0f} to protect volume."
                )
                positioning_advice = "Monitor demand before adjusting price upward."

        # 2. Overpriced vs market median
        elif price_vs_median_pct >= 8.0:
            if low_stock:
                action = "MAINTAIN"
                recommended_price = current_price
                confidence = "Medium"
                reason = (
                    f"Priced {price_vs_median_pct:.1f}% above market median (₹{market_median:.0f}), "
                    f"but stock is low ({stock_units} units). Avoid discounting until inventory is replenished."
                )
                positioning_advice = "Restock inventory before running price reductions."
                alert_type = "low_stock"
            elif sales_trend_pct <= -5.0 or price_vs_median_pct >= 15.0:
                # Target slightly above median (never blindly match the cheapest!)
                target = max(min_allowed_price, market_median * 1.02)
                if target < current_price - 1.0:
                    action = "DECREASE"
                    recommended_price = float(round(target))
                    confidence = "High" if (len(norm_prices) >= 2 and sales_trend_pct <= -10.0) else "Medium"
                    reason = (
                        f"Your price (₹{current_price:.0f}) is {price_vs_median_pct:.1f}% above the market median (₹{market_median:.0f}) "
                        f"and sales dropped {abs(sales_trend_pct):.1f}% over 3 months. "
                        f"Reducing to ₹{recommended_price:.0f} improves competitiveness while staying above your ₹{min_allowed_price:.0f} minimum margin floor."
                    )
                    positioning_advice = "Avoid matching the cheapest listing (₹{:.0f}); stay near the market median to protect margin.".format(market_min)
                    alert_type = "overpriced"
                else:
                    action = "MAINTAIN"
                    recommended_price = current_price
                    confidence = "High"
                    reason = (
                        f"Your price is {price_vs_median_pct:.1f}% above market median (₹{market_median:.0f}), "
                        f"but lowering it would breach your {min_margin_pct:.0f}% minimum margin guardrail (₹{min_allowed_price:.0f}). "
                        f"Maintain ₹{current_price:.0f} and differentiate on quality or bundles."
                    )
                    positioning_advice = "Margin guardrail active: compete on organic quality, bundles, or pack value rather than price."
                    alert_type = "overpriced"
            else:
                action = "MAINTAIN"
                recommended_price = current_price
                confidence = "Medium"
                reason = (
                    f"Priced {price_vs_median_pct:.1f}% above market median (₹{market_median:.0f}), "
                    f"yet sales remain stable ({sales_trend_pct:+.1f}%). Customers accept your premium positioning."
                )
                positioning_advice = "Premium positioning is working; no need to cut price."
        # 3. Competitively positioned
        else:
            if current_margin < min_margin_pct:
                action = "INCREASE"
                recommended_price = float(round(min_allowed_price))
                confidence = "High"
                reason = (
                    f"Competitively priced near market median (₹{market_median:.0f}), "
                    f"but current margin ({current_margin:.1f}%) violates your {min_margin_pct:.0f}% minimum margin guardrail. "
                    f"Raise to ₹{recommended_price:.0f}."
                )
                positioning_advice = "Margin guardrail triggered: restore minimum profitability."
                alert_type = "low_margin"
            else:
                action = "MAINTAIN"
                recommended_price = current_price
                confidence = "High" if len(norm_prices) >= 2 else "Medium"
                reason = (
                    f"Well-positioned within {abs(price_vs_median_pct):.1f}% of market median (₹{market_median:.0f}) "
                    f"with a healthy {current_margin:.1f}% gross margin. Keep ₹{current_price:.0f}."
                )
                positioning_advice = "Optimal price zone: monitor competitors monthly."

    # CRITICAL GUARDRAIL ENFORCEMENT
    if recommended_price < min_allowed_price:
        recommended_price = float(round(min_allowed_price, 2))

    expected_profit = calc_gross_profit(recommended_price, cost)
    expected_margin = calc_gross_margin_pct(recommended_price, cost)
    price_diff = round(recommended_price - current_price, 2)
    margin_diff_pts = round(expected_margin - current_margin, 2)

    # Guardrail compliance check (allow 0.1% rounding tolerance)
    guardrail_compliant = expected_margin >= (min_margin_pct - 0.1)

    # Estimated monthly profit impact (based on latest/avg monthly volume)
    monthly_vol = avg_monthly_units if avg_monthly_units > 0 else 50.0
    # Conservative demand elasticity adjustment for simulation
    if action == "DECREASE" and current_price > 0:
        pct_drop = (current_price - recommended_price) / current_price
        projected_vol = monthly_vol * (1.0 + min(0.35, pct_drop * 1.4))
    elif action == "INCREASE" and current_price > 0:
        pct_rise = (recommended_price - current_price) / current_price
        projected_vol = monthly_vol * max(0.85, 1.0 - pct_rise * 0.4)
    else:
        projected_vol = monthly_vol

    current_monthly_profit = round(current_profit * monthly_vol, 2)
    projected_monthly_profit = round(expected_profit * projected_vol, 2)
    projected_monthly_profit_delta = round(projected_monthly_profit - current_monthly_profit, 2)

    return {
        "sku": sku,
        "product_name": name,
        "category": product["category"],
        "pack_size": product["pack_size"],
        "unit": product["unit"],
        "cost_inr": cost,
        "current_price_inr": current_price,
        "recommended_price_inr": round(recommended_price, 2),
        "price_diff_inr": price_diff,
        "current_gross_profit_inr": current_profit,
        "expected_gross_profit_inr": expected_profit,
        "current_margin_pct": current_margin,
        "expected_margin_pct": expected_margin,
        "margin_diff_pts": margin_diff_pts,
        "min_margin_pct": min_margin_pct,
        "min_allowed_price_inr": min_allowed_price,
        "guardrail_compliant": guardrail_compliant,
        "market_min_inr": market_min,
        "market_median_inr": market_median,
        "market_max_inr": market_max,
        "competitor_count": len(norm_prices),
        "price_vs_median_pct": price_vs_median_pct,
        "stock_units": stock_units,
        "low_stock": low_stock,
        "total_units_3m": total_units_3m,
        "avg_monthly_units": avg_monthly_units,
        "sales_trend_pct": sales_trend_pct,
        "action": action,
        "confidence": confidence,
        "reason": reason,
        "positioning_advice": positioning_advice,
        "alert_type": alert_type,
        "decision_status": decision_status,
        "projected_monthly_profit_delta_inr": projected_monthly_profit_delta,
    }

