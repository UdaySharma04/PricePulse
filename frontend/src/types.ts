export interface DashboardKPIs {
  total_products: number;
  avg_gross_margin_pct: number;
  products_overpriced: number;
  products_underpriced: number;
  products_needing_attention: number;
  potential_margin_improvement_pts: number;
  projected_monthly_profit_gain_inr: number;
}

export interface PriceDistributionItem {
  bucket: string;
  count: number;
  fill: string;
}

export interface MarginChartItem {
  category: string;
  current_margin: number;
  expected_margin: number;
  count: number;
}

export interface CompetitorComparisonChartItem {
  sku: string;
  name: string;
  your_price: number;
  market_median: number;
  recommended_price: number;
}

export interface PricingAlert {
  sku: string;
  product_name: string;
  severity: 'high' | 'medium' | 'warning';
  type: string;
  message: string;
}

export interface InsightItem {
  sku: string;
  name: string;
  summary: string;
}

export interface BusinessInsights {
  losing_profit: InsightItem[];
  overpriced: InsightItem[];
  healthy: InsightItem[];
  immediate_attention: PricingAlert[];
}

export interface SuccessMetrics {
  product_match_accuracy_pct: number;
  benchmark_pairs_evaluated: number;
  guardrail_compliance_pct: number;
  simulated_margin_impact_pts: number;
  simulated_monthly_profit_gain_inr: number;
  time_to_first_recommendation_sec: number;
}

export interface Recommendation {
  sku: string;
  product_name: string;
  category: string;
  pack_size: number;
  unit: string;
  cost_inr: number;
  current_price_inr: number;
  recommended_price_inr: number;
  price_diff_inr: number;
  current_gross_profit_inr: number;
  expected_gross_profit_inr: number;
  current_margin_pct: number;
  expected_margin_pct: number;
  margin_diff_pts: number;
  min_margin_pct: number;
  min_allowed_price_inr: number;
  guardrail_compliant: boolean;
  market_min_inr: number | null;
  market_median_inr: number | null;
  market_max_inr: number | null;
  competitor_count: number;
  price_vs_median_pct: number;
  stock_units: number;
  low_stock: boolean;
  total_units_3m: number;
  avg_monthly_units: number;
  sales_trend_pct: number;
  action: 'INCREASE' | 'DECREASE' | 'MAINTAIN';
  confidence: 'High' | 'Medium' | 'Low';
  reason: string;
  positioning_advice: string;
  alert_type: string | null;
  decision_status: 'pending' | 'accepted' | 'rejected';
  projected_monthly_profit_delta_inr: number;
}

export interface DashboardData {
  kpis: DashboardKPIs;
  price_distribution: PriceDistributionItem[];
  margin_chart: MarginChartItem[];
  competitor_comparison: CompetitorComparisonChartItem[];
  recent_recommendations: Recommendation[];
  alerts: PricingAlert[];
  business_insights: BusinessInsights;
  success_metrics: SuccessMetrics;
}

export interface Product {
  id: number;
  sku: string;
  product_name: string;
  category: string;
  pack_size: number;
  unit: string;
  cost_inr: number;
  current_price_inr: number;
  stock_units: number;
  min_margin_pct: number;
  units_sold_3m: number;
  gross_profit_inr: number;
  gross_margin_pct: number;
  min_allowed_price_inr: number;
}

export interface CompetitorListingMatch {
  match_id: number;
  sku: string;
  similarity_score: number;
  match_status: 'auto_matched' | 'confirmed' | 'rejected';
  listing_id: number;
  competitor: string;
  listing_title: string;
  pack_size: number;
  unit: string;
  price_inr: number;
  in_stock: number;
  observed_date: string;
  source_type: string;
  source_label: string;
  normalized_price_inr: number;
  unit_price_per_100: number;
  base_unit: string;
}

export interface CompetitorComparison {
  sku: string;
  product_name: string;
  category: string;
  pack_size: number;
  unit: string;
  your_price_inr: number;
  market_median_inr: number | null;
  market_low_inr: number | null;
  market_high_inr: number | null;
  price_diff_inr: number | null;
  price_diff_pct: number | null;
  listings: CompetitorListingMatch[];
}

export interface SimulationResult {
  sku: string;
  product_name: string;
  cost_inr: number;
  old_price_inr: number;
  test_price_inr: number;
  old_gross_profit_inr: number;
  new_gross_profit_inr: number;
  profit_per_unit_diff_inr: number;
  old_margin_pct: number;
  new_margin_pct: number;
  margin_diff_pts: number;
  min_margin_pct: number;
  min_allowed_price_inr: number;
  guardrail_ok: boolean;
  avg_monthly_units: number;
  simulated_monthly_units: number;
  old_monthly_profit_inr: number;
  simulated_monthly_profit_inr: number;
  simulated_monthly_profit_diff_inr: number;
  note: string;
}

