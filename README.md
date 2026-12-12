# Price Pulse — Competitive Pricing Intelligence MVP

Price Pulse is an explainable competitive pricing intelligence platform for small businesses. Instead of just showing raw charts, it combines your product costs, margins, inventory, and 3-month sales history with unit-normalized competitor prices to recommend exact selling prices—with plain-language explanations and strict minimum-margin guardrails.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Recharts, Lucide React
- **Backend:** Python 3.11+, FastAPI, SQLite (`price_pulse.db`)

## Core Features

1. **Analytics Dashboard & Business Insights:** Live KPIs (total products, avg gross margin, overpriced/underpriced counts, potential margin lift), price distribution & category margin charts, pricing alerts, plain-language insights, and real calculated success metrics (30-pair product match accuracy, 100% guardrail compliance, simulated margin impact, time to first recommendation).
2. **Product Management & CSV Import:** Search, filter, add, edit, delete, view 3-month sales & recommendation details, and bulk import product catalogues via CSV.
3. **Competitor Intelligence & Fuzzy Unit-Price Matching:** Normalizes pack sizes (e.g., `1kg` vs `500g`, `1L` vs `500ml`) before comparing prices, matches product names using synonym-aware fuzzy matching, displays source & observation date, and lets owners manually confirm or reject matches.
4. **Intelligent Pricing Recommendation Engine:** Computes `INCREASE`, `DECREASE`, or `MAINTAIN` recommendations with confidence indicators, plain-language reasons, positioning advice, and strict enforcement of the owner's minimum acceptable gross margin (`Cost / (1 - Min Margin)`).
5. **What-If Price Simulator:** Interactive price & demand scenario sliders showing live gross profit, gross margin, monthly profit impact, and guardrail checks before applying a new price.

## Quick Start (Local)

### 1. Start the Backend (FastAPI)

```powershell
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

The SQLite database (`backend/price_pulse.db`) is automatically initialized and seeded with the **40-product GreenLeaf Organics** demo dataset on startup.

### 2. Start the Frontend (React + Vite)

Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

## Demo Walkthrough (GreenLeaf Organics)

1. Open the **Analytics Dashboard** to see the 40-product GreenLeaf Organics overview, alerts, and success metrics.
2. Check **Competitor Intelligence** to inspect unit-normalized comparisons (e.g., `500g` vs `1kg` almonds, `200g` vs `100g` turmeric) and confirm/reject matches.
3. Open **Pricing Recommendations** to review `INCREASE` (e.g., *Organic Jaggery Powder*, *Organic Moong Dal*) and `DECREASE` (e.g., *Raw Forest Honey*, *Organic Rolled Oats*) recommendations with plain-language reasoning.
4. Click **What-If** on any product to test prices interactively, verify the minimum-margin guardrail, and apply or accept the recommendation.
5. Use **Reset GreenLeaf Demo** in the sidebar anytime to restore the initial 40-product demo state.

