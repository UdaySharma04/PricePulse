import time
from matching import run_matching_for_all

# 40 realistic GreenLeaf Organics products (GL001-GL008 match the official starter data)
DEMO_PRODUCTS = [
    # (sku, product_name, category, pack_size, unit, cost_inr, current_price_inr, stock_units, min_margin_pct)
    ("GL001", "Organic Turmeric Powder", "Spices", 200, "g", 78, 149, 320, 22.0),
    ("GL002", "Organic Jaggery Powder", "Sweeteners", 500, "g", 62, 99, 540, 20.0),
    ("GL003", "Cold Pressed Groundnut Oil", "Oils", 1000, "ml", 235, 399, 150, 22.0),
    ("GL004", "Organic Moong Dal", "Pulses", 1000, "g", 128, 169, 410, 18.0),
    ("GL005", "Raw Forest Honey", "Sweeteners", 250, "g", 140, 349, 95, 25.0),
    ("GL006", "Organic Brown Rice", "Grains", 1000, "g", 82, 145, 600, 20.0),
    ("GL007", "A2 Cow Ghee", "Dairy", 500, "ml", 520, 749, 70, 20.0),
    ("GL008", "Organic Rolled Oats", "Grains", 500, "g", 70, 189, 260, 22.0),
    ("GL009", "California Almonds", "Dry Fruits", 500, "g", 300, 450, 180, 22.0),
    ("GL010", "Whole Cashews W320", "Dry Fruits", 250, "g", 185, 295, 140, 22.0),
    ("GL011", "Kashmiri Walnuts", "Dry Fruits", 250, "g", 210, 399, 85, 24.0),
    ("GL012", "Organic Chia Seeds", "Superfoods", 250, "g", 95, 139, 310, 22.0),
    ("GL013", "Organic Flax Seeds", "Superfoods", 500, "g", 75, 149, 280, 20.0),
    ("GL014", "Organic Besan (Chickpea Flour)", "Flours", 500, "g", 48, 89, 420, 20.0),
    ("GL015", "Whole Wheat Chakki Atta", "Flours", 5000, "g", 215, 315, 210, 18.0),
    ("GL016", "Green Cardamom", "Spices", 50, "g", 125, 235, 65, 25.0),
    ("GL017", "Organic Cumin Seeds", "Spices", 200, "g", 88, 129, 290, 20.0),
    ("GL018", "Organic Toor Dal", "Pulses", 1000, "g", 138, 225, 340, 18.0),
    ("GL019", "Organic Masoor Dal", "Pulses", 1000, "g", 112, 175, 295, 18.0),
    ("GL020", "Organic Ragi Flour", "Flours", 500, "g", 42, 79, 360, 20.0),
    ("GL021", "Organic Black Raisins", "Dry Fruits", 250, "g", 92, 185, 130, 22.0),
    ("GL022", "Medjool Dates", "Dry Fruits", 500, "g", 260, 499, 45, 22.0),
    ("GL023", "Organic Green Tea", "Beverages", 100, "g", 110, 249, 175, 25.0),
    ("GL024", "Cold Pressed Coconut Oil", "Oils", 500, "ml", 165, 245, 220, 22.0),
    ("GL025", "Cold Pressed Mustard Oil", "Oils", 1000, "ml", 195, 289, 190, 20.0),
    ("GL026", "Organic Quinoa", "Grains", 500, "g", 130, 265, 160, 22.0),
    ("GL027", "Organic Basmati Rice", "Grains", 1000, "g", 125, 195, 380, 20.0),
    ("GL028", "Himalayan Pink Salt", "Spices", 1000, "g", 45, 95, 500, 25.0),
    ("GL029", "Organic Black Pepper", "Spices", 100, "g", 85, 165, 145, 22.0),
    ("GL030", "Organic Cinnamon Sticks", "Spices", 100, "g", 72, 115, 210, 22.0),
    ("GL031", "Organic Peanut Butter", "Spreads", 500, "g", 145, 219, 190, 22.0),
    ("GL032", "Apple Cider Vinegar", "Beverages", 500, "ml", 135, 325, 110, 25.0),
    ("GL033", "Organic Ashwagandha Powder", "Superfoods", 200, "g", 115, 179, 165, 24.0),
    ("GL034", "Organic Moringa Powder", "Superfoods", 200, "g", 95, 199, 125, 24.0),
    ("GL035", "Organic Kabuli Chana", "Pulses", 1000, "g", 135, 189, 275, 18.0),
    ("GL036", "Organic Jowar Flour", "Flours", 500, "g", 44, 85, 310, 20.0),
    ("GL037", "Organic Bajra Flour", "Flours", 500, "g", 40, 75, 290, 20.0),
    ("GL038", "Filter Coffee Powder", "Beverages", 250, "g", 140, 235, 130, 22.0),
    ("GL039", "Organic Pumpkin Seeds", "Superfoods", 250, "g", 125, 269, 95, 22.0),
    ("GL040", "Organic Sunflower Seeds", "Superfoods", 250, "g", 80, 125, 240, 22.0),
]

# 3 months of sales history (sep, oct, nov)
DEMO_SALES = [
    # GL001-GL008 exact starter data
    ("GL001", [( "2026-09", 210), ("2026-10", 225), ("2026-11", 218)]),
    ("GL002", [("2026-09", 480), ("2026-10", 610), ("2026-11", 690)]),   # underpriced, booming
    ("GL003", [("2026-09", 120), ("2026-10", 115), ("2026-11", 122)]),
    ("GL004", [("2026-09", 350), ("2026-10", 420), ("2026-11", 455)]),   # underpriced, growing
    ("GL005", [("2026-09", 60), ("2026-10", 41), ("2026-11", 28)]),      # overpriced, falling
    ("GL006", [("2026-09", 300), ("2026-10", 290), ("2026-11", 305)]),
    ("GL007", [("2026-09", 55), ("2026-10", 58), ("2026-11", 61)]),
    ("GL008", [("2026-09", 140), ("2026-10", 96), ("2026-11", 70)]),     # overpriced, falling
    # GL009-GL040
    ("GL009", [("2026-09", 110), ("2026-10", 92), ("2026-11", 78)]),     # overpriced almonds
    ("GL010", [("2026-09", 130), ("2026-10", 135), ("2026-11", 132)]),
    ("GL011", [("2026-09", 75), ("2026-10", 58), ("2026-11", 44)]),      # overpriced walnuts
    ("GL012", [("2026-09", 190), ("2026-10", 235), ("2026-11", 270)]),   # underpriced chia
    ("GL013", [("2026-09", 140), ("2026-10", 145), ("2026-11", 148)]),
    ("GL014", [("2026-09", 260), ("2026-10", 275), ("2026-11", 268)]),
    ("GL015", [("2026-09", 180), ("2026-10", 215), ("2026-11", 240)]),   # underpriced atta
    ("GL016", [("2026-09", 80), ("2026-10", 85), ("2026-11", 82)]),
    ("GL017", [("2026-09", 160), ("2026-10", 195), ("2026-11", 220)]),   # underpriced cumin
    ("GL018", [("2026-09", 175), ("2026-10", 140), ("2026-11", 115)]),   # overpriced toor dal
    ("GL019", [("2026-09", 180), ("2026-10", 185), ("2026-11", 182)]),
    ("GL020", [("2026-09", 210), ("2026-10", 205), ("2026-11", 215)]),
    ("GL021", [("2026-09", 95), ("2026-10", 72), ("2026-11", 58)]),      # overpriced raisins
    ("GL022", [("2026-09", 85), ("2026-10", 92), ("2026-11", 98)]),      # low stock + high price
    ("GL023", [("2026-09", 110), ("2026-10", 88), ("2026-11", 65)]),     # overpriced green tea
    ("GL024", [("2026-09", 150), ("2026-10", 185), ("2026-11", 205)]),   # underpriced coconut oil
    ("GL025", [("2026-09", 135), ("2026-10", 142), ("2026-11", 140)]),
    ("GL026", [("2026-09", 90), ("2026-10", 70), ("2026-11", 55)]),      # overpriced quinoa
    ("GL027", [("2026-09", 240), ("2026-10", 245), ("2026-11", 250)]),
    ("GL028", [("2026-09", 320), ("2026-10", 330), ("2026-11", 325)]),
    ("GL029", [("2026-09", 105), ("2026-10", 110), ("2026-11", 108)]),
    ("GL030", [("2026-09", 125), ("2026-10", 155), ("2026-11", 175)]),   # underpriced cinnamon
    ("GL031", [("2026-09", 145), ("2026-10", 175), ("2026-11", 195)]),   # underpriced peanut butter
    ("GL032", [("2026-09", 90), ("2026-10", 68), ("2026-11", 50)]),      # overpriced ACV
    ("GL033", [("2026-09", 115), ("2026-10", 140), ("2026-11", 160)]),   # underpriced ashwagandha
    ("GL034", [("2026-09", 95), ("2026-10", 78), ("2026-11", 62)]),      # overpriced moringa
    ("GL035", [("2026-09", 165), ("2026-10", 198), ("2026-11", 220)]),   # underpriced kabuli chana
    ("GL036", [("2026-09", 180), ("2026-10", 185), ("2026-11", 188)]),
    ("GL037", [("2026-09", 170), ("2026-10", 175), ("2026-11", 172)]),
    ("GL038", [("2026-09", 95), ("2026-10", 98), ("2026-11", 102)]),
    ("GL039", [("2026-09", 88), ("2026-10", 66), ("2026-11", 52)]),      # overpriced pumpkin seeds
    ("GL040", [("2026-09", 155), ("2026-10", 188), ("2026-11", 210)]),   # underpriced sunflower seeds
]

# Synthetic competitor listings (first 21 match starter data, rest cover GL009-GL040 with varied pack sizes & synonyms)
DEMO_COMPETITORS = [
    ("FarmRoot", "Organic Haldi (Turmeric) Powder 200g", 200, "g", 155, 1, "2026-12-05"),
    ("PureBasket", "Turmeric Powder Organic", 100, "g", 82, 1, "2026-12-05"),
    ("DesiHarvest", "Organic Turmeric Powder Pouch", 500, "g", 340, 1, "2026-12-04"),
    ("FarmRoot", "Organic Jaggery Powder 500 g", 500, "g", 135, 1, "2026-12-05"),
    ("PureBasket", "Desi Gud Powder (Organic)", 1000, "g", 249, 1, "2026-12-05"),
    ("DesiHarvest", "Jaggery Powder Chemical Free", 500, "g", 129, 0, "2026-12-04"),
    ("FarmRoot", "Wood Pressed Groundnut Oil 1L", 1000, "ml", 410, 1, "2026-12-05"),
    ("PureBasket", "Cold Pressed Peanut Oil", 500, "ml", 215, 1, "2026-12-05"),
    ("FarmRoot", "Organic Green Moong Dal Split 1kg", 1000, "g", 199, 1, "2026-12-05"),
    ("PureBasket", "Moong Dal Organic", 500, "g", 105, 1, "2026-12-05"),
    ("DesiHarvest", "Organic Moong Dal", 1000, "g", 205, 1, "2026-12-04"),
    ("FarmRoot", "Wild Forest Honey Raw 250g", 250, "g", 275, 1, "2026-12-05"),
    ("PureBasket", "Raw Honey Unprocessed", 500, "g", 499, 1, "2026-12-05"),
    ("DesiHarvest", "Forest Honey", 250, "g", 260, 1, "2026-12-04"),
    ("FarmRoot", "Organic Brown Rice 1kg", 1000, "g", 149, 1, "2026-12-05"),
    ("DesiHarvest", "Brown Rice Unpolished", 5000, "g", 690, 1, "2026-12-04"),
    ("FarmRoot", "A2 Desi Cow Ghee 500ml", 500, "ml", 795, 1, "2026-12-05"),
    ("PureBasket", "A2 Gir Cow Ghee", 250, "ml", 420, 1, "2026-12-05"),
    ("FarmRoot", "Rolled Oats Organic 500g", 500, "g", 139, 1, "2026-12-05"),
    ("PureBasket", "Organic Oats Rolled", 1000, "g", 255, 1, "2026-12-05"),
    ("DesiHarvest", "Rolled Oats", 500, "g", 145, 1, "2026-12-04"),
    # GL009 Almonds (your 500g = 450; market median ~405-415)
    ("FarmRoot", "California Badam Almonds 500g", 500, "g", 415, 1, "2026-12-05"),
    ("PureBasket", "Almonds California", 1000, "g", 790, 1, "2026-12-05"),
    ("DesiHarvest", "California Almonds", 250, "g", 210, 1, "2026-12-04"),
    # GL010 Cashews
    ("FarmRoot", "Organic Kaju Whole W320 250g", 250, "g", 290, 1, "2026-12-05"),
    ("PureBasket", "Whole Cashews W320", 500, "g", 595, 1, "2026-12-05"),
    # GL011 Walnuts (your 250g = 399; market ~340)
    ("FarmRoot", "Kashmiri Akhrot Walnuts 250g", 250, "g", 335, 1, "2026-12-05"),
    ("DesiHarvest", "Kashmiri Walnuts Kernels", 500, "g", 690, 1, "2026-12-04"),
    # GL012 Chia Seeds (your 250g = 139; market ~179)
    ("FarmRoot", "Organic Chia Seeds 250g", 250, "g", 179, 1, "2026-12-05"),
    ("PureBasket", "Raw Chia Seeds", 500, "g", 349, 1, "2026-12-05"),
    # GL013 Flax Seeds
    ("FarmRoot", "Organic Flax Seeds 500g", 500, "g", 145, 1, "2026-12-05"),
    ("DesiHarvest", "Flaxseed Organic", 250, "g", 78, 1, "2026-12-04"),
    # GL014 Besan
    ("FarmRoot", "Organic Chana Besan 500g", 500, "g", 92, 1, "2026-12-05"),
    ("PureBasket", "Chickpea Flour Besan", 1000, "g", 178, 1, "2026-12-05"),
    # GL015 Atta (your 5kg = 315; market ~365)
    ("FarmRoot", "Whole Wheat Chakki Atta 5kg", 5000, "g", 365, 1, "2026-12-05"),
    ("DesiHarvest", "Organic Whole Wheat Atta", 1000, "g", 75, 1, "2026-12-04"),
    # GL016 Green Cardamom
    ("FarmRoot", "Organic Elaichi Green Cardamom 50g", 50, "g", 240, 1, "2026-12-05"),
    ("PureBasket", "Green Cardamom Pods", 100, "g", 460, 1, "2026-12-05"),
    # GL017 Cumin Seeds (your 200g = 129; market ~165)
    ("FarmRoot", "Organic Jeera Cumin Seeds 200g", 200, "g", 165, 1, "2026-12-05"),
    ("DesiHarvest", "Cumin Seeds Whole", 500, "g", 399, 1, "2026-12-04"),
    # GL018 Toor Dal (your 1kg = 225; market ~189)
    ("FarmRoot", "Organic Arhar Toor Dal 1kg", 1000, "g", 189, 1, "2026-12-05"),
    ("PureBasket", "Toor Dal Unpolished", 500, "g", 96, 1, "2026-12-05"),
    # GL019 Masoor Dal
    ("FarmRoot", "Organic Red Lentil Masoor Dal 1kg", 1000, "g", 179, 1, "2026-12-05"),
    ("DesiHarvest", "Masoor Dal", 500, "g", 88, 1, "2026-12-04"),
    # GL020 Ragi Flour
    ("FarmRoot", "Organic Finger Millet Ragi Flour 500g", 500, "g", 82, 1, "2026-12-05"),
    ("PureBasket", "Ragi Flour Organic", 1000, "g", 159, 1, "2026-12-05"),
    # GL021 Black Raisins (your 250g = 185; market ~149)
    ("FarmRoot", "Organic Kishmish Black Raisins 250g", 250, "g", 149, 1, "2026-12-05"),
    ("DesiHarvest", "Black Raisins Seedless", 500, "g", 295, 1, "2026-12-04"),
    # GL022 Medjool Dates (your 500g = 499; market ~440, low stock 45)
    ("FarmRoot", "Medjool Dates 500g", 500, "g", 440, 1, "2026-12-05"),
    ("PureBasket", "Khajoor Medjool Dates", 250, "g", 225, 1, "2026-12-05"),
    # GL023 Green Tea (your 100g = 249; market ~195)
    ("FarmRoot", "Organic Green Tea Leaves 100g", 100, "g", 195, 1, "2026-12-05"),
    ("DesiHarvest", "Green Tea Loose Leaf", 250, "g", 475, 1, "2026-12-04"),
    # GL024 Coconut Oil (your 500ml = 245; market ~295)
    ("FarmRoot", "Cold Pressed Coconut Oil 500ml", 500, "ml", 295, 1, "2026-12-05"),
    ("PureBasket", "Virgin Coconut Oil Cold Pressed", 1000, "ml", 580, 1, "2026-12-05"),
    # GL025 Mustard Oil
    ("FarmRoot", "Cold Pressed Mustard Oil 1L", 1000, "ml", 295, 1, "2026-12-05"),
    ("DesiHarvest", "Mustard Oil Cold Pressed", 500, "ml", 148, 1, "2026-12-04"),
    # GL026 Quinoa (your 500g = 265; market ~215)
    ("FarmRoot", "Organic Quinoa 500g", 500, "g", 215, 1, "2026-12-05"),
    ("PureBasket", "White Quinoa Organic", 1000, "g", 420, 1, "2026-12-05"),
    # GL027 Basmati Rice
    ("FarmRoot", "Organic Basmati Rice 1kg", 1000, "g", 199, 1, "2026-12-05"),
    ("DesiHarvest", "Basmati Rice Aged", 5000, "g", 960, 1, "2026-12-04"),
    # GL028 Himalayan Pink Salt
    ("FarmRoot", "Himalayan Pink Salt 1kg", 1000, "g", 95, 1, "2026-12-05"),
    ("PureBasket", "Pink Salt Crystal", 500, "g", 50, 1, "2026-12-05"),
    # GL029 Black Pepper
    ("FarmRoot", "Organic Black Pepper Whole 100g", 100, "g", 160, 1, "2026-12-05"),
    ("DesiHarvest", "Black Peppercorns", 200, "g", 330, 1, "2026-12-04"),
    # GL030 Cinnamon Sticks (your 100g = 115; market ~145)
    ("FarmRoot", "Organic Cinnamon Sticks 100g", 100, "g", 145, 1, "2026-12-05"),
    ("PureBasket", "Ceylon Cinnamon Sticks", 200, "g", 285, 1, "2026-12-05"),
    # GL031 Peanut Butter (your 500g = 219; market ~265)
    ("FarmRoot", "Organic Peanut Butter Unsweetened 500g", 500, "g", 265, 1, "2026-12-05"),
    ("DesiHarvest", "Peanut Butter Creamy", 1000, "g", 510, 1, "2026-12-04"),
    # GL032 Apple Cider Vinegar (your 500ml = 325; market ~255)
    ("FarmRoot", "Apple Cider Vinegar Raw 500ml", 500, "ml", 255, 1, "2026-12-05"),
    ("PureBasket", "Apple Cider Vinegar with Mother", 1000, "ml", 495, 1, "2026-12-05"),
    # GL033 Ashwagandha Powder (your 200g = 179; market ~225)
    ("FarmRoot", "Organic Ashwagandha Powder 200g", 200, "g", 225, 1, "2026-12-05"),
    ("DesiHarvest", "Ashwagandha Root Powder", 500, "g", 540, 1, "2026-12-04"),
    # GL034 Moringa Powder (your 200g = 199; market ~159)
    ("FarmRoot", "Organic Moringa Powder 200g", 200, "g", 159, 1, "2026-12-05"),
    ("PureBasket", "Moringa Leaf Powder", 500, "g", 390, 1, "2026-12-05"),
    # GL035 Kabuli Chana (your 1kg = 189; market ~229)
    ("FarmRoot", "Organic Kabuli Chana 1kg", 1000, "g", 229, 1, "2026-12-05"),
    ("DesiHarvest", "Kabuli Chana Whole", 500, "g", 118, 1, "2026-12-04"),
    # GL036 Jowar Flour
    ("FarmRoot", "Organic Sorghum Jowar Flour 500g", 500, "g", 88, 1, "2026-12-05"),
    ("PureBasket", "Jowar Flour", 1000, "g", 170, 1, "2026-12-05"),
    # GL037 Bajra Flour
    ("FarmRoot", "Organic Pearl Millet Bajra Flour 500g", 500, "g", 78, 1, "2026-12-05"),
    ("DesiHarvest", "Bajra Flour", 1000, "g", 150, 1, "2026-12-04"),
    # GL038 Filter Coffee Powder
    ("FarmRoot", "South Indian Filter Coffee Powder 250g", 250, "g", 240, 1, "2026-12-05"),
    ("PureBasket", "Filter Coffee Powder", 500, "g", 470, 1, "2026-12-05"),
    # GL039 Pumpkin Seeds (your 250g = 269; market ~215)
    ("FarmRoot", "Organic Pumpkin Seeds 250g", 250, "g", 215, 1, "2026-12-05"),
    ("DesiHarvest", "Raw Pumpkin Seeds", 500, "g", 420, 1, "2026-12-04"),
    # GL040 Sunflower Seeds (your 250g = 125; market ~159)
    ("FarmRoot", "Organic Sunflower Seeds 250g", 250, "g", 159, 1, "2026-12-05"),
    ("PureBasket", "Roasted Sunflower Seeds", 500, "g", 310, 1, "2026-12-05"),
]


def seed_greenleaf_demo(conn, force: bool = False) -> dict:
    start = time.perf_counter()
    cur = conn.cursor()

    existing_count = cur.execute("SELECT COUNT(*) FROM products").fetchone()[0]
    if existing_count > 0 and not force:
        return {"seeded": False, "products": existing_count}

    if force:
        cur.executescript(
            """
            DELETE FROM recommendation_decisions;
            DELETE FROM product_matches;
            DELETE FROM sales_history;
            DELETE FROM competitor_listings;
            DELETE FROM products;
            """
        )

    for sku, name, cat, pack, unit, cost, price, stock, min_m in DEMO_PRODUCTS:
        cur.execute(
            """
            INSERT INTO products (sku, product_name, category, pack_size, unit, cost_inr, current_price_inr, stock_units, min_margin_pct)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (sku, name, cat, pack, unit, cost, price, stock, min_m),
        )

    price_lookup = {p[0]: p[6] for p in DEMO_PRODUCTS}
    for sku, months in DEMO_SALES:
        p_inr = price_lookup[sku]
        for month, units in months:
            cur.execute(
                """
                INSERT INTO sales_history (sku, month, units_sold, price_inr)
                VALUES (?, ?, ?, ?)
                """,
                (sku, month, units, p_inr),
            )

    for comp, title, pack, unit, price, in_stock, obs_date in DEMO_COMPETITORS:
        cur.execute(
            """
            INSERT INTO competitor_listings (competitor, listing_title, pack_size, unit, price_inr, in_stock, observed_date, source_type, source_label)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'synthetic_demo', 'Synthetic Demo Market Feed (GreenLeaf Benchmark)')
            """,
            (comp, title, pack, unit, price, in_stock, obs_date),
        )

    conn.commit()
    matched = run_matching_for_all(conn)
    elapsed_ms = round((time.perf_counter() - start) * 1000, 1)

    cur.execute(
        """
        INSERT INTO app_meta (key, value) VALUES ('time_to_first_rec_ms', ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
        """,
        (str(elapsed_ms),),
    )
    conn.commit()
    return {
        "seeded": True,
        "products": len(DEMO_PRODUCTS),
        "competitor_listings": len(DEMO_COMPETITORS),
        "matched": matched,
        "time_to_first_rec_ms": elapsed_ms,
    }

