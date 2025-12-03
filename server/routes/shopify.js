import express from 'express';
import { getShopifyOrders } from '../services/shopifyService.js';

const router = express.Router();

function getDateRange(query) {
  const endDate = query.endDate || new Date().toISOString().split('T')[0];
  const startDate = query.startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  return { startDate, endDate };
}

// Get Shopify orders (Shawq only)
router.get('/orders', (req, res) => {
  try {
    const { startDate, endDate } = getDateRange(req.query);
    const orders = getShopifyOrders(startDate, endDate);
    res.json({ store: 'shawq', orders });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
