import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import cron from 'node-cron';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import { initDatabase } from './db/database.js';
import metaRoutes from './routes/meta.js';
import sallaRoutes from './routes/salla.js';
import shopifyRoutes from './routes/shopify.js';
import manualRoutes from './routes/manual.js';
import analyticsRoutes from './routes/analytics.js';
import { syncMetaData } from './services/metaService.js';
import { syncSallaData } from './services/sallaService.js';
import { syncShopifyData } from './services/shopifyService.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize database
initDatabase();

// API Routes
app.use('/api/meta', metaRoutes);
app.use('/api/salla', sallaRoutes);
app.use('/api/shopify', shopifyRoutes);
app.use('/api/manual', manualRoutes);
app.use('/api/analytics', analyticsRoutes);

// Store list endpoint
app.get('/api/stores', (req, res) => {
  res.json({
    stores: [
      {
        id: 'vironax',
        name: 'VironaX',
        description: "Men's Jewelry - Sterling Silver Rings & Misbaha",
        ecommerce: 'Salla',
        markets: 'GCC (Saudi Arabia, UAE, Kuwait, Qatar, Oman)'
      },
      {
        id: 'shawq',
        name: 'Shawq',
        description: 'Palestinian & Syrian Apparel',
        ecommerce: 'Shopify',
        markets: 'Western (USA, UK, Canada, Germany, Netherlands)'
      }
    ]
  });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Sync all stores
async function syncAllStores() {
  console.log('Starting sync for all stores...');
  
  // VironaX
  await syncMetaData('vironax');
  await syncSallaData();
  
  // Shawq
  await syncMetaData('shawq');
  await syncShopifyData();
  
  console.log('All stores synced');
}

// Manual sync endpoint
app.post('/api/sync', async (req, res) => {
  try {
    const { store } = req.body;
    
    if (store === 'vironax') {
      const meta = await syncMetaData('vironax');
      const salla = await syncSallaData();
      res.json({ store: 'vironax', meta, salla, syncedAt: new Date().toISOString() });
    } else if (store === 'shawq') {
      const meta = await syncMetaData('shawq');
      const shopify = await syncShopifyData();
      res.json({ store: 'shawq', meta, shopify, syncedAt: new Date().toISOString() });
    } else {
      // Sync all
      await syncAllStores();
      res.json({ message: 'All stores synced', syncedAt: new Date().toISOString() });
    }
  } catch (error) {
    console.error('Sync error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Serve static files in production
const clientDistPath = path.join(__dirname, '../client/dist');
if (fs.existsSync(clientDistPath)) {
  console.log('📁 Serving static files from client/dist');
  app.use(express.static(clientDistPath));
  
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ error: 'Not found' });
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
} else {
  console.log('⚠️ Client dist not found - API only mode');
  app.get('/', (req, res) => {
    res.json({ 
      message: 'Multi-Store Dashboard API',
      stores: ['vironax', 'shawq'],
      endpoints: [
        '/api/stores',
        '/api/analytics/dashboard?store=vironax',
        '/api/analytics/dashboard?store=shawq'
      ]
    });
  });
}

// Scheduled sync (every hour)
cron.schedule('0 * * * *', async () => {
  console.log('Running scheduled sync...');
  try {
    await syncAllStores();
  } catch (error) {
    console.error('Scheduled sync failed:', error);
  }
});

// Initial sync on startup
setTimeout(async () => {
  console.log('Running initial sync...');
  try {
    await syncAllStores();
  } catch (error) {
    console.error('Initial sync failed:', error);
  }
}, 5000);

app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`📊 Multi-Store Dashboard API ready`);
  console.log(`   Stores: VironaX (Salla) | Shawq (Shopify)`);
});
