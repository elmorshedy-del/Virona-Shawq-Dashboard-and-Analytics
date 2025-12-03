import express from 'express';
import { getSallaOrders } from '../services/sallaService.js';

const router = express.Router();

function getDateRange(query) {
  const endDate = query.endDate || new Date().toISOString().split('T')[0];
  const startDate = query.startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  return { startDate, endDate };
}

// Get Salla orders (VironaX only)
router.get('/orders', (req, res) => {
  try {
    const { startDate, endDate } = getDateRange(req.query);
    const orders = getSallaOrders(startDate, endDate);
    res.json({ store: 'vironax', orders });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
