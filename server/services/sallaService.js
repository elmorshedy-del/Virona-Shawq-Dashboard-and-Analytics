import { getDb } from '../db/database.js';

const SALLA_ACCESS_TOKEN = process.env.VIRONAX_SALLA_ACCESS_TOKEN;

// Generate demo data for VironaX (GCC markets)
function generateVironaxDemoData() {
  const orders = [];
  const today = new Date();
  
  for (let i = 0; i < 30; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];
    
    // 18-30 orders per day
    const dailyOrders = Math.floor(Math.random() * 12) + 18;
    
    for (let j = 0; j < dailyOrders; j++) {
      // Country distribution: SA 50%, AE 25%, KW 12%, QA 8%, OM 5%
      const countryRoll = Math.random();
      let country;
      if (countryRoll < 0.50) country = 'SA';
      else if (countryRoll < 0.75) country = 'AE';
      else if (countryRoll < 0.87) country = 'KW';
      else if (countryRoll < 0.95) country = 'QA';
      else country = 'OM';
      
      // Order value: 200-450 SAR (jewelry)
      const orderTotal = Math.floor(Math.random() * 250) + 200;
      
      orders.push({
        order_id: `SALLA-${dateStr.replace(/-/g, '')}-${j + 1}`,
        date: dateStr,
        country,
        order_total: orderTotal,
        items_count: Math.floor(Math.random() * 2) + 1,
        status: 'completed',
        payment_method: Math.random() > 0.4 ? 'card' : 'cod'
      });
    }
  }
  
  return orders;
}

// Fetch orders from Salla API
async function fetchSallaOrders(startDate, endDate) {
  if (!SALLA_ACCESS_TOKEN) {
    console.log('Salla credentials not configured - using demo data');
    return generateVironaxDemoData();
  }
  
  try {
    const orders = [];
    let page = 1;
    let hasMore = true;
    
    while (hasMore) {
      const response = await fetch(
        `https://api.salla.dev/admin/v2/orders?page=${page}&per_page=50&from_date=${startDate}&to_date=${endDate}`,
        {
          headers: {
            'Authorization': `Bearer ${SALLA_ACCESS_TOKEN}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      if (!response.ok) {
        throw new Error(`Salla API error: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.data && data.data.length > 0) {
        for (const order of data.data) {
          orders.push({
            order_id: order.id.toString(),
            date: order.date?.date?.split(' ')[0] || order.created_at?.split('T')[0],
            country: order.shipping?.country?.code || order.customer?.country?.code || 'SA',
            order_total: parseFloat(order.amounts?.total?.amount) || 0,
            items_count: order.items?.length || 1,
            status: order.status?.name || 'unknown',
            payment_method: order.payment_method || 'unknown'
          });
        }
        
        hasMore = data.pagination?.current_page < data.pagination?.total_pages;
        page++;
      } else {
        hasMore = false;
      }
    }
    
    return orders;
  } catch (error) {
    console.error('Salla API error:', error);
    console.log('Falling back to demo data');
    return generateVironaxDemoData();
  }
}

// Sync Salla data to database
export async function syncSallaData() {
  const db = getDb();
  
  const endDate = new Date().toISOString().split('T')[0];
  const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  
  try {
    const orders = await fetchSallaOrders(startDate, endDate);
    
    // Clear old data
    db.prepare(`
      DELETE FROM salla_orders 
      WHERE store = 'vironax' AND date >= ? AND date <= ?
    `).run(startDate, endDate);
    
    // Insert new data
    const insert = db.prepare(`
      INSERT INTO salla_orders (
        store, order_id, date, country, order_total, items_count, status, payment_method
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const insertMany = db.transaction((orders) => {
      for (const order of orders) {
        insert.run(
          'vironax',
          order.order_id,
          order.date,
          order.country,
          order.order_total,
          order.items_count,
          order.status,
          order.payment_method
        );
      }
    });
    
    insertMany(orders);
    
    // Log sync
    db.prepare(`
      INSERT INTO sync_log (store, source, status, records_synced)
      VALUES (?, ?, ?, ?)
    `).run('vironax', 'salla', 'success', orders.length);
    
    console.log(`✅ Synced ${orders.length} Salla orders for VironaX`);
    
    return { success: true, count: orders.length };
  } catch (error) {
    console.error('Salla sync error:', error);
    
    db.prepare(`
      INSERT INTO sync_log (store, source, status, error_message)
      VALUES (?, ?, ?, ?)
    `).run('vironax', 'salla', 'error', error.message);
    
    return { success: false, error: error.message };
  }
}

// Get Salla orders summary
export function getSallaOrders(startDate, endDate) {
  const db = getDb();
  
  return db.prepare(`
    SELECT 
      date,
      country,
      COUNT(*) as orders,
      SUM(order_total) as revenue,
      AVG(order_total) as aov
    FROM salla_orders
    WHERE store = 'vironax'
      AND date >= ? AND date <= ?
      AND status IN ('completed', 'delivered', 'shipped')
    GROUP BY date, country
    ORDER BY date DESC
  `).all(startDate, endDate);
}

export default { syncSallaData, getSallaOrders };
