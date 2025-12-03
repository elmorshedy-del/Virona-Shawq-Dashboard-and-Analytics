import { getDb } from '../db/database.js';
import { getStoreConfig } from './metaService.js';

// Get e-commerce orders based on store
function getEcommerceOrders(store, startDate, endDate) {
  const db = getDb();
  
  if (store === 'vironax') {
    return db.prepare(`
      SELECT date, country, COUNT(*) as orders, SUM(order_total) as revenue
      FROM salla_orders
      WHERE store = 'vironax' AND date >= ? AND date <= ?
      GROUP BY date, country
    `).all(startDate, endDate);
  } else {
    return db.prepare(`
      SELECT date, country_code as country, COUNT(*) as orders, SUM(order_total) as revenue
      FROM shopify_orders
      WHERE store = 'shawq' AND date >= ? AND date <= ?
        AND financial_status = 'paid'
      GROUP BY date, country_code
    `).all(startDate, endDate);
  }
}

// Get manual orders for store
function getManualOrders(store, startDate, endDate) {
  const db = getDb();
  
  return db.prepare(`
    SELECT date, country, SUM(orders_count) as orders, SUM(revenue) as revenue
    FROM manual_orders
    WHERE store = ? AND date >= ? AND date <= ?
    GROUP BY date, country
  `).all(store, startDate, endDate);
}

// Get Meta metrics for store
function getMetaMetrics(store, startDate, endDate) {
  const db = getDb();
  
  return db.prepare(`
    SELECT 
      date,
      SUM(spend) as spend,
      SUM(impressions) as impressions,
      SUM(reach) as reach,
      SUM(clicks) as clicks,
      SUM(landing_page_views) as lpv,
      SUM(add_to_cart) as atc,
      SUM(checkouts_initiated) as checkouts,
      SUM(conversions) as meta_conversions,
      AVG(cpm) as cpm,
      AVG(frequency) as frequency
    FROM meta_daily_metrics
    WHERE store = ? AND date >= ? AND date <= ?
    GROUP BY date
    ORDER BY date
  `).all(store, startDate, endDate);
}

// Overview KPIs
export function getOverview(store, startDate, endDate) {
  const db = getDb();
  
  // Get total spend
  const metaData = db.prepare(`
    SELECT 
      SUM(spend) as total_spend,
      SUM(impressions) as total_impressions,
      SUM(clicks) as total_clicks,
      AVG(cpm) as avg_cpm,
      AVG(frequency) as avg_frequency
    FROM meta_daily_metrics
    WHERE store = ? AND date >= ? AND date <= ?
  `).get(store, startDate, endDate);
  
  // Get e-commerce orders
  let ecomOrders;
  if (store === 'vironax') {
    ecomOrders = db.prepare(`
      SELECT COUNT(*) as orders, SUM(order_total) as revenue
      FROM salla_orders
      WHERE store = 'vironax' AND date >= ? AND date <= ?
    `).get(startDate, endDate);
  } else {
    ecomOrders = db.prepare(`
      SELECT COUNT(*) as orders, SUM(order_total) as revenue
      FROM shopify_orders
      WHERE store = 'shawq' AND date >= ? AND date <= ?
        AND financial_status = 'paid'
    `).get(startDate, endDate);
  }
  
  // Get manual orders
  const manualOrders = db.prepare(`
    SELECT SUM(orders_count) as orders, SUM(revenue) as revenue
    FROM manual_orders
    WHERE store = ? AND date >= ? AND date <= ?
  `).get(store, startDate, endDate);
  
  const totalOrders = (ecomOrders?.orders || 0) + (manualOrders?.orders || 0);
  const totalRevenue = (ecomOrders?.revenue || 0) + (manualOrders?.revenue || 0);
  const totalSpend = metaData?.total_spend || 0;
  
  return {
    spend: totalSpend,
    orders: totalOrders,
    revenue: totalRevenue,
    aov: totalOrders > 0 ? totalRevenue / totalOrders : 0,
    cac: totalOrders > 0 ? totalSpend / totalOrders : 0,
    roas: totalSpend > 0 ? totalRevenue / totalSpend : 0,
    impressions: metaData?.total_impressions || 0,
    clicks: metaData?.total_clicks || 0,
    cpm: metaData?.avg_cpm || 0,
    frequency: metaData?.avg_frequency || 0,
    ctr: metaData?.total_impressions > 0 
      ? (metaData.total_clicks / metaData.total_impressions) * 100 
      : 0
  };
}

// Daily trends
export function getTrends(store, startDate, endDate) {
  const metaData = getMetaMetrics(store, startDate, endDate);
  const ecomOrders = getEcommerceOrders(store, startDate, endDate);
  const manualOrders = getManualOrders(store, startDate, endDate);
  
  // Group orders by date
  const ordersByDate = {};
  for (const row of ecomOrders) {
    if (!ordersByDate[row.date]) ordersByDate[row.date] = { orders: 0, revenue: 0 };
    ordersByDate[row.date].orders += row.orders;
    ordersByDate[row.date].revenue += row.revenue;
  }
  for (const row of manualOrders) {
    if (!ordersByDate[row.date]) ordersByDate[row.date] = { orders: 0, revenue: 0 };
    ordersByDate[row.date].orders += row.orders;
    ordersByDate[row.date].revenue += row.revenue;
  }
  
  // Combine into trends
  return metaData.map(day => {
    const orders = ordersByDate[day.date]?.orders || 0;
    const revenue = ordersByDate[day.date]?.revenue || 0;
    
    return {
      date: day.date,
      spend: day.spend,
      orders,
      revenue,
      aov: orders > 0 ? revenue / orders : 0,
      cac: orders > 0 ? day.spend / orders : 0,
      roas: day.spend > 0 ? revenue / day.spend : 0,
      impressions: day.impressions,
      clicks: day.clicks,
      cpm: day.cpm,
      ctr: day.impressions > 0 ? (day.clicks / day.impressions) * 100 : 0,
      frequency: day.frequency
    };
  }).sort((a, b) => a.date.localeCompare(b.date));
}

// Campaign metrics with full funnel
export function getCampaignMetrics(store, startDate, endDate, breakdown = null) {
  const db = getDb();
  
  let groupBy = 'campaign_id, campaign_name';
  let selectExtra = 'campaign_id, campaign_name';
  
  if (breakdown === 'country') {
    groupBy += ', country';
    selectExtra += ', country';
  } else if (breakdown === 'age' || breakdown === 'gender' || breakdown === 'placement') {
    // These would require additional API fields - just use campaign for now
  }
  
  const campaigns = db.prepare(`
    SELECT 
      ${selectExtra},
      SUM(spend) as spend,
      SUM(impressions) as impressions,
      SUM(reach) as reach,
      SUM(clicks) as clicks,
      SUM(landing_page_views) as landing_page_views,
      SUM(add_to_cart) as add_to_cart,
      SUM(checkouts_initiated) as checkouts_initiated,
      SUM(conversions) as conversions,
      SUM(conversion_value) as conversion_value,
      AVG(cpm) as cpm,
      AVG(cpc) as cpc,
      AVG(ctr) as ctr,
      AVG(frequency) as frequency
    FROM meta_daily_metrics
    WHERE store = ? AND date >= ? AND date <= ?
    GROUP BY ${groupBy}
    ORDER BY spend DESC
  `).all(store, startDate, endDate);
  
  // Calculate derived metrics
  return campaigns.map(c => ({
    ...c,
    aov: c.conversions > 0 ? c.conversion_value / c.conversions : 0,
    cac: c.conversions > 0 ? c.spend / c.conversions : 0,
    roas: c.spend > 0 ? c.conversion_value / c.spend : 0,
    lpv_rate: c.clicks > 0 ? (c.landing_page_views / c.clicks) * 100 : 0,
    atc_rate: c.landing_page_views > 0 ? (c.add_to_cart / c.landing_page_views) * 100 : 0,
    checkout_rate: c.add_to_cart > 0 ? (c.checkouts_initiated / c.add_to_cart) * 100 : 0,
    conversion_rate: c.checkouts_initiated > 0 ? (c.conversions / c.checkouts_initiated) * 100 : 0
  }));
}

// Country metrics combining all sources
export function getCountryMetrics(store, startDate, endDate) {
  const db = getDb();
  const config = getStoreConfig(store);
  
  // Meta spend by country
  const metaByCountry = db.prepare(`
    SELECT 
      country,
      SUM(spend) as spend,
      SUM(impressions) as impressions,
      SUM(clicks) as clicks,
      AVG(cpm) as cpm
    FROM meta_daily_metrics
    WHERE store = ? AND date >= ? AND date <= ?
    GROUP BY country
  `).all(store, startDate, endDate);
  
  // E-commerce orders by country
  let ecomByCountry;
  if (store === 'vironax') {
    ecomByCountry = db.prepare(`
      SELECT country, COUNT(*) as orders, SUM(order_total) as revenue
      FROM salla_orders
      WHERE store = 'vironax' AND date >= ? AND date <= ?
      GROUP BY country
    `).all(startDate, endDate);
  } else {
    ecomByCountry = db.prepare(`
      SELECT country_code as country, COUNT(*) as orders, SUM(order_total) as revenue
      FROM shopify_orders
      WHERE store = 'shawq' AND date >= ? AND date <= ?
        AND financial_status = 'paid'
      GROUP BY country_code
    `).all(startDate, endDate);
  }
  
  // Manual orders by country
  const manualByCountry = db.prepare(`
    SELECT country, SUM(orders_count) as orders, SUM(revenue) as revenue
    FROM manual_orders
    WHERE store = ? AND date >= ? AND date <= ?
    GROUP BY country
  `).all(store, startDate, endDate);
  
  // Combine all data
  const countries = {};
  
  for (const row of metaByCountry) {
    if (!countries[row.country]) {
      countries[row.country] = {
        country: row.country,
        country_name: config.countryNames[row.country] || row.country,
        spend: 0, orders: 0, revenue: 0, impressions: 0, clicks: 0, cpm: 0
      };
    }
    countries[row.country].spend = row.spend;
    countries[row.country].impressions = row.impressions;
    countries[row.country].clicks = row.clicks;
    countries[row.country].cpm = row.cpm;
  }
  
  for (const row of ecomByCountry) {
    if (!countries[row.country]) {
      countries[row.country] = {
        country: row.country,
        country_name: config.countryNames[row.country] || row.country,
        spend: 0, orders: 0, revenue: 0, impressions: 0, clicks: 0, cpm: 0
      };
    }
    countries[row.country].orders += row.orders;
    countries[row.country].revenue += row.revenue;
  }
  
  for (const row of manualByCountry) {
    if (!countries[row.country]) {
      countries[row.country] = {
        country: row.country,
        country_name: config.countryNames[row.country] || row.country,
        spend: 0, orders: 0, revenue: 0, impressions: 0, clicks: 0, cpm: 0
      };
    }
    countries[row.country].orders += row.orders;
    countries[row.country].revenue += row.revenue;
  }
  
  // Calculate derived metrics
  return Object.values(countries).map(c => ({
    ...c,
    aov: c.orders > 0 ? c.revenue / c.orders : 0,
    cac: c.orders > 0 ? c.spend / c.orders : 0,
    roas: c.spend > 0 ? c.revenue / c.spend : 0
  })).sort((a, b) => b.spend - a.spend);
}

// Budget efficiency analysis
export function getEfficiency(store, startDate, endDate) {
  const trends = getTrends(store, startDate, endDate);
  
  if (trends.length < 2) {
    return { status: 'insufficient_data', message: 'Need at least 2 days of data' };
  }
  
  // Calculate marginal metrics
  let totalSpend = 0, totalOrders = 0;
  let prevSpend = 0, prevOrders = 0;
  const dailyEfficiency = [];
  
  for (let i = 0; i < trends.length; i++) {
    const day = trends[i];
    totalSpend += day.spend;
    totalOrders += day.orders;
    
    if (i > 0) {
      const marginalSpend = day.spend - prevSpend;
      const marginalOrders = day.orders - prevOrders;
      const marginalCAC = marginalOrders > 0 ? marginalSpend / marginalOrders : null;
      const avgCAC = totalOrders > 0 ? totalSpend / totalOrders : 0;
      
      dailyEfficiency.push({
        date: day.date,
        spend: day.spend,
        orders: day.orders,
        cac: day.cac,
        marginal_cac: marginalCAC,
        avg_cac: avgCAC,
        efficiency_ratio: avgCAC > 0 && marginalCAC ? avgCAC / marginalCAC : null,
        frequency: day.frequency,
        roas: day.roas
      });
    }
    
    prevSpend = day.spend;
    prevOrders = day.orders;
  }
  
  // Overall efficiency status
  const recentDays = dailyEfficiency.slice(-7);
  const avgMarginalCAC = recentDays.filter(d => d.marginal_cac).reduce((sum, d) => sum + d.marginal_cac, 0) / recentDays.filter(d => d.marginal_cac).length;
  const avgCAC = totalOrders > 0 ? totalSpend / totalOrders : 0;
  const avgFrequency = recentDays.reduce((sum, d) => sum + d.frequency, 0) / recentDays.length;
  
  let status = 'healthy';
  let message = 'Budget efficiency is good';
  
  if (avgMarginalCAC > avgCAC * 1.5) {
    status = 'warning';
    message = 'Marginal CAC is significantly higher than average - diminishing returns detected';
  } else if (avgMarginalCAC > avgCAC * 2) {
    status = 'critical';
    message = 'Severe diminishing returns - consider reducing budget';
  }
  
  if (avgFrequency > 3.5) {
    status = status === 'healthy' ? 'warning' : status;
    message += '. High frequency indicates audience saturation.';
  }
  
  return {
    status,
    message,
    avg_cac: avgCAC,
    marginal_cac: avgMarginalCAC,
    frequency: avgFrequency,
    efficiency_ratio: avgCAC > 0 ? avgCAC / avgMarginalCAC : 1,
    daily: dailyEfficiency
  };
}

// Efficiency trends for charts
export function getEfficiencyTrends(store, startDate, endDate) {
  const efficiency = getEfficiency(store, startDate, endDate);
  
  if (efficiency.status === 'insufficient_data') {
    return { error: efficiency.message };
  }
  
  // Calculate 7-day rolling averages
  const daily = efficiency.daily;
  const withRolling = daily.map((day, i) => {
    const window = daily.slice(Math.max(0, i - 6), i + 1);
    const rollingCAC = window.reduce((sum, d) => sum + d.cac, 0) / window.length;
    const rollingROAS = window.reduce((sum, d) => sum + d.roas, 0) / window.length;
    
    return {
      ...day,
      rolling_cac: rollingCAC,
      rolling_roas: rollingROAS
    };
  });
  
  return {
    trends: withRolling,
    summary: {
      avg_cac: efficiency.avg_cac,
      marginal_cac: efficiency.marginal_cac,
      efficiency_ratio: efficiency.efficiency_ratio,
      frequency: efficiency.frequency
    }
  };
}

// Funnel diagnostics
export function getDiagnostics(store, startDate, endDate) {
  const db = getDb();
  
  const funnel = db.prepare(`
    SELECT 
      SUM(impressions) as impressions,
      SUM(clicks) as clicks,
      SUM(landing_page_views) as lpv,
      SUM(add_to_cart) as atc,
      SUM(checkouts_initiated) as checkouts,
      SUM(conversions) as conversions,
      AVG(frequency) as frequency,
      AVG(ctr) as ctr
    FROM meta_daily_metrics
    WHERE store = ? AND date >= ? AND date <= ?
  `).get(store, startDate, endDate);
  
  const diagnostics = [];
  
  // Frequency check
  if (funnel.frequency > 4) {
    diagnostics.push({
      type: 'critical',
      metric: 'frequency',
      value: funnel.frequency,
      threshold: 4,
      message: 'Very high frequency - audience fatigue likely',
      recommendation: 'Expand targeting or reduce budget'
    });
  } else if (funnel.frequency > 3) {
    diagnostics.push({
      type: 'warning',
      metric: 'frequency',
      value: funnel.frequency,
      threshold: 3,
      message: 'Elevated frequency - monitor for fatigue',
      recommendation: 'Consider expanding audience'
    });
  }
  
  // CTR check
  if (funnel.ctr < 0.8) {
    diagnostics.push({
      type: 'warning',
      metric: 'ctr',
      value: funnel.ctr,
      threshold: 0.8,
      message: 'Low CTR - creatives may need refresh',
      recommendation: 'Test new creative angles and hooks'
    });
  }
  
  // Landing page drop-off
  const lpvRate = funnel.clicks > 0 ? (funnel.lpv / funnel.clicks) * 100 : 0;
  if (lpvRate < 50) {
    diagnostics.push({
      type: 'warning',
      metric: 'lpv_rate',
      value: lpvRate,
      threshold: 50,
      message: 'High landing page drop-off',
      recommendation: 'Check page load speed and mobile experience'
    });
  }
  
  // Cart abandonment
  const checkoutRate = funnel.atc > 0 ? (funnel.checkouts / funnel.atc) * 100 : 0;
  if (checkoutRate < 30) {
    diagnostics.push({
      type: 'warning',
      metric: 'checkout_rate',
      value: checkoutRate,
      threshold: 30,
      message: 'High cart abandonment',
      recommendation: 'Review shipping costs and checkout friction'
    });
  }
  
  // Checkout completion
  const purchaseRate = funnel.checkouts > 0 ? (funnel.conversions / funnel.checkouts) * 100 : 0;
  if (purchaseRate < 40) {
    diagnostics.push({
      type: 'warning',
      metric: 'purchase_rate',
      value: purchaseRate,
      threshold: 40,
      message: 'Low checkout completion',
      recommendation: 'Simplify checkout, add trust signals, check payment options'
    });
  }
  
  return {
    funnel: {
      impressions: funnel.impressions,
      clicks: funnel.clicks,
      lpv: funnel.lpv,
      atc: funnel.atc,
      checkouts: funnel.checkouts,
      conversions: funnel.conversions,
      rates: {
        ctr: funnel.ctr,
        lpv_rate: lpvRate,
        atc_rate: funnel.lpv > 0 ? (funnel.atc / funnel.lpv) * 100 : 0,
        checkout_rate: checkoutRate,
        purchase_rate: purchaseRate
      }
    },
    diagnostics,
    frequency: funnel.frequency
  };
}

// Smart recommendations
export function getRecommendations(store, startDate, endDate) {
  const efficiency = getEfficiency(store, startDate, endDate);
  const diagnostics = getDiagnostics(store, startDate, endDate);
  const campaigns = getCampaignMetrics(store, startDate, endDate);
  
  const recommendations = [];
  
  // Budget recommendations
  if (efficiency.status === 'critical') {
    recommendations.push({
      priority: 1,
      category: 'budget',
      action: 'Reduce ad spend by 20-30%',
      reason: `Marginal CAC (${efficiency.marginal_cac?.toFixed(2)}) is ${((efficiency.marginal_cac / efficiency.avg_cac - 1) * 100).toFixed(0)}% higher than average`,
      expected_impact: 'Improve efficiency without significant volume loss'
    });
  }
  
  // Frequency recommendations
  if (diagnostics.frequency > 3.5) {
    recommendations.push({
      priority: 2,
      category: 'audience',
      action: 'Expand targeting or refresh creatives',
      reason: `Frequency at ${diagnostics.frequency.toFixed(1)} indicates audience saturation`,
      expected_impact: 'Reduce fatigue and improve response rates'
    });
  }
  
  // Campaign-specific recommendations
  const underperformers = campaigns.filter(c => c.roas < 1);
  if (underperformers.length > 0) {
    recommendations.push({
      priority: 3,
      category: 'campaigns',
      action: `Review or pause ${underperformers.length} underperforming campaign(s)`,
      reason: `Campaigns with ROAS < 1: ${underperformers.map(c => c.campaign_name).join(', ')}`,
      expected_impact: 'Reallocate budget to better performers'
    });
  }
  
  // Funnel recommendations
  for (const diag of diagnostics.diagnostics) {
    recommendations.push({
      priority: diag.type === 'critical' ? 2 : 4,
      category: 'funnel',
      action: diag.recommendation,
      reason: diag.message,
      expected_impact: 'Improve conversion rate'
    });
  }
  
  return recommendations.sort((a, b) => a.priority - b.priority);
}

// Full dashboard data in one call
export function getDashboardData(store, startDate, endDate) {
  return {
    overview: getOverview(store, startDate, endDate),
    trends: getTrends(store, startDate, endDate),
    campaigns: getCampaignMetrics(store, startDate, endDate),
    countries: getCountryMetrics(store, startDate, endDate),
    diagnostics: getDiagnostics(store, startDate, endDate),
    efficiency: getEfficiency(store, startDate, endDate)
  };
}

export default {
  getOverview,
  getTrends,
  getCampaignMetrics,
  getCountryMetrics,
  getEfficiency,
  getEfficiencyTrends,
  getDiagnostics,
  getRecommendations,
  getDashboardData
};
