import express from 'express';
import { getDb } from '../db/database.js';

const router = express.Router();

// Get store from query (default: vironax)
function getStore(query) {
  const store = query.store || 'vironax';
  if (!['vironax', 'shawq'].includes(store)) {
    return 'vironax';
  }
  return store;
}

// Get all manual orders for a store
router.get('/', (req, res) => {
  try {
    const db = getDb();
    const store = getStore(req.query);
    const { startDate, endDate } = req.query;
    
    let query = 'SELECT * FROM manual_orders WHERE store = ?';
    const params = [store];
    
    if (startDate) {
      query += ' AND date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      query += ' AND date <= ?';
      params.push(endDate);
    }
    
    query += ' ORDER BY date DESC, created_at DESC';
    
    const orders = db.prepare(query).all(...params);
    res.json({ store, orders });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add manual order
router.post('/', (req, res) => {
  try {
    const db = getDb();
    const { store = 'vironax', date, country, campaign, orders_count, revenue, source = 'whatsapp', notes } = req.body;
    
    if (!date || !country || !orders_count || !revenue) {
      return res.status(400).json({ error: 'Missing required fields: date, country, orders_count, revenue' });
    }
    
    const result = db.prepare(`
      INSERT INTO manual_orders (store, date, country, campaign, orders_count, revenue, source, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(store, date, country, campaign, orders_count, revenue, source, notes);
    
    res.json({ success: true, id: result.lastInsertRowid });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update manual order
router.put('/:id', (req, res) => {
  try {
    const db = getDb();
    const { id } = req.params;
    const { date, country, campaign, orders_count, revenue, source, notes } = req.body;
    
    const result = db.prepare(`
      UPDATE manual_orders 
      SET date = ?, country = ?, campaign = ?, orders_count = ?, revenue = ?, source = ?, notes = ?
      WHERE id = ?
    `).run(date, country, campaign, orders_count, revenue, source, notes, id);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Delete manual order
router.delete('/:id', (req, res) => {
  try {
    const db = getDb();
    const { id } = req.params;
    
    const result = db.prepare('DELETE FROM manual_orders WHERE id = ?').run(id);
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Bulk delete
router.post('/delete-bulk', (req, res) => {
  try {
    const db = getDb();
    const { store = 'vironax', scope, startDate, endDate } = req.body;
    
    let query = 'DELETE FROM manual_orders WHERE store = ?';
    const params = [store];
    
    const now = new Date();
    
    switch (scope) {
      case 'day':
        const today = now.toISOString().split('T')[0];
        query += ' AND date = ?';
        params.push(today);
        break;
      case 'week':
        const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        query += ' AND date >= ?';
        params.push(weekAgo);
        break;
      case 'month':
        const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        query += ' AND date >= ?';
        params.push(monthAgo);
        break;
      case 'year':
        const yearAgo = new Date(now - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        query += ' AND date >= ?';
        params.push(yearAgo);
        break;
      case 'custom':
        if (startDate) {
          query += ' AND date >= ?';
          params.push(startDate);
        }
        if (endDate) {
          query += ' AND date <= ?';
          params.push(endDate);
        }
        break;
      case 'all':
        // No additional conditions
        break;
      default:
        return res.status(400).json({ error: 'Invalid scope' });
    }
    
    const result = db.prepare(query).run(...params);
    
    res.json({ success: true, deleted: result.changes });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get summary stats
router.get('/summary', (req, res) => {
  try {
    const db = getDb();
    const store = getStore(req.query);
    const { startDate, endDate } = req.query;
    
    let query = `
      SELECT 
        COUNT(*) as total_entries,
        SUM(orders_count) as total_orders,
        SUM(revenue) as total_revenue
      FROM manual_orders 
      WHERE store = ?
    `;
    const params = [store];
    
    if (startDate) {
      query += ' AND date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      query += ' AND date <= ?';
      params.push(endDate);
    }
    
    const summary = db.prepare(query).get(...params);
    res.json({ store, ...summary });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
