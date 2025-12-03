import express from 'express';
import { getCampaigns, getCampaignsByCountry, getStoreConfig } from '../services/metaService.js';

const router = express.Router();

function getStore(query) {
  const store = query.store || 'vironax';
  if (!['vironax', 'shawq'].includes(store)) {
    return 'vironax';
  }
  return store;
}

function getDateRange(query) {
  const endDate = query.endDate || new Date().toISOString().split('T')[0];
  const startDate = query.startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  return { startDate, endDate };
}

// Get campaigns
router.get('/campaigns', (req, res) => {
  try {
    const store = getStore(req.query);
    const { startDate, endDate } = getDateRange(req.query);
    const campaigns = getCampaigns(store, startDate, endDate);
    res.json({ store, campaigns });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get campaigns by country
router.get('/campaigns/by-country', (req, res) => {
  try {
    const store = getStore(req.query);
    const { startDate, endDate } = getDateRange(req.query);
    const data = getCampaignsByCountry(store, startDate, endDate);
    res.json({ store, countries: data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get store config
router.get('/config', (req, res) => {
  try {
    const store = getStore(req.query);
    const config = getStoreConfig(store);
    res.json({ 
      store,
      countries: config.countries,
      countryNames: config.countryNames
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
