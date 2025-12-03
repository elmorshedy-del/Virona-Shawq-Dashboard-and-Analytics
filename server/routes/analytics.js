import express from 'express';
import {
  getOverview,
  getTrends,
  getCampaignMetrics,
  getCountryMetrics,
  getEfficiency,
  getEfficiencyTrends,
  getDiagnostics,
  getRecommendations,
  getDashboardData
} from '../services/analyticsService.js';

const router = express.Router();

// Helper to get date range from query
function getDateRange(query) {
  const endDate = query.endDate || new Date().toISOString().split('T')[0];
  const startDate = query.startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  return { startDate, endDate };
}

// Helper to get store from query (default: vironax)
function getStore(query) {
  const store = query.store || 'vironax';
  if (!['vironax', 'shawq'].includes(store)) {
    return 'vironax';
  }
  return store;
}

// Full dashboard data
router.get('/dashboard', (req, res) => {
  try {
    const store = getStore(req.query);
    const { startDate, endDate } = getDateRange(req.query);
    const data = getDashboardData(store, startDate, endDate);
    res.json({ store, ...data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Overview KPIs
router.get('/overview', (req, res) => {
  try {
    const store = getStore(req.query);
    const { startDate, endDate } = getDateRange(req.query);
    const data = getOverview(store, startDate, endDate);
    res.json({ store, ...data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Daily trends
router.get('/trends', (req, res) => {
  try {
    const store = getStore(req.query);
    const { startDate, endDate } = getDateRange(req.query);
    const data = getTrends(store, startDate, endDate);
    res.json({ store, trends: data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Campaign metrics
router.get('/campaigns', (req, res) => {
  try {
    const store = getStore(req.query);
    const { startDate, endDate } = getDateRange(req.query);
    const breakdown = req.query.breakdown || null;
    const data = getCampaignMetrics(store, startDate, endDate, breakdown);
    res.json({ store, campaigns: data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Country metrics
router.get('/countries', (req, res) => {
  try {
    const store = getStore(req.query);
    const { startDate, endDate } = getDateRange(req.query);
    const data = getCountryMetrics(store, startDate, endDate);
    res.json({ store, countries: data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Budget efficiency
router.get('/efficiency', (req, res) => {
  try {
    const store = getStore(req.query);
    const { startDate, endDate } = getDateRange(req.query);
    const data = getEfficiency(store, startDate, endDate);
    res.json({ store, ...data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Efficiency trends for charts
router.get('/efficiency/trends', (req, res) => {
  try {
    const store = getStore(req.query);
    const { startDate, endDate } = getDateRange(req.query);
    const data = getEfficiencyTrends(store, startDate, endDate);
    res.json({ store, ...data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Funnel diagnostics
router.get('/diagnostics', (req, res) => {
  try {
    const store = getStore(req.query);
    const { startDate, endDate } = getDateRange(req.query);
    const data = getDiagnostics(store, startDate, endDate);
    res.json({ store, ...data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Recommendations
router.get('/recommendations', (req, res) => {
  try {
    const store = getStore(req.query);
    const { startDate, endDate } = getDateRange(req.query);
    const data = getRecommendations(store, startDate, endDate);
    res.json({ store, recommendations: data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
