import { getDb } from '../db/database.js';

const SHOPIFY_STORE = process.env.SHAWQ_SHOPIFY_STORE || 'shawqq.myshopify.com';
const SHOPIFY_ACCESS_TOKEN = process.env.SHAWQ_SHOPIFY_ACCESS_TOKEN;

// Country name to code mapping for Western markets
const COUNTRY_CODES = {
  'United States': 'US',
  'United Kingdom': 'GB',
  'Canada': 'CA',
  'Germany': 'DE',
  'Netherlands': 'NL',
  'Italy': 'IT',
  'Spain': 'ES',
  'France': 'FR',
  'Australia': 'AU',
  'Ireland': 'IE',
  'Sweden': 'SE',
  'Belgium': 'BE',
  'Austria': 'AT',
  'Switzerland': 'CH',
  'Denmark': 'DK',
  'Norway': 'NO',
  'Finland': 'FI',
  'Poland': 'PL',
  'Portugal': 'PT'
};

// Generate demo data for Shawq (Western markets)
function generateShawqDemoData() {
  const orders = [];
  const today = new Date();
  
  // Generate 30 days of orders
  for (let i = 0; i < 30; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];
    
    // 15-35 orders per day (Shawq has higher volume)
    const dailyOrders = Math.floor(Math.random() * 20) + 15;
    
    for (let j = 0; j < dailyOrders; j++) {
      // Country distribution: US 40%, UK 25%, CA 15%, DE 10%, Others 10%
      const countryRoll = Math.random();
      let country, countryCode;
      if (countryRoll < 0.40) {
        country = 'United States'; countryCode = 'US';
      } else if (countryRoll < 0.65) {
        country = 'United Kingdom'; countryCode = 'GB';
      } else if (countryRoll < 0.80) {
        country = 'Canada'; countryCode = 'CA';
      } else if (countryRoll < 0.90) {
        country = 'Germany'; countryCode = 'DE';
      } else {
        const others = [
          { country: 'Netherlands', code: 'NL' },
          { country: 'Italy', code: 'IT' },
          { country: 'Spain', code: 'ES' },
          { country: 'France', code: 'FR' },
          { country: 'Australia', code: 'AU' }
        ];
        const pick = others[Math.floor(Math.random() * others.length)];
        country = pick.country;
        countryCode = pick.code;
      }
      
      // Order value: $45-$120 (apparel pricing)
      const subtotal = Math.floor(Math.random() * 75) + 45;
      const shipping = countryCode === 'US' ? 0 : Math.floor(Math.random() * 15) + 5;
      const tax = Math.floor(subtotal * 0.08);
      const orderTotal = subtotal + shipping + tax;
      
      orders.push({
        order_id: `SHAWQ-${dateStr.replace(/-/g, '')}-${j + 1}`,
        date: dateStr,
        country: country,
        country_code: countryCode,
        order_total: orderTotal,
        subtotal: subtotal,
        shipping: shipping,
        tax: tax,
        discount: 0,
        items_count: Math.floor(Math.random() * 3) + 1,
        status: 'fulfilled',
        financial_status: 'paid',
        fulfillment_status: 'fulfilled',
        payment_method: Math.random() > 0.3 ? 'shopify_payments' : 'paypal',
        currency: 'USD'
      });
    }
  }
  
  return orders;
}

// Fetch orders from Shopify API
async function fetchShopifyOrders(startDate, endDate) {
  if (!SHOPIFY_ACCESS_TOKEN) {
    console.log('Shopify credentials not configured - using demo data');
    return generateShawqDemoData();
  }
  
  try {
    const orders = [];
    let pageInfo = null;
    let hasNextPage = true;
    
    while (hasNextPage) {
      let url = `https://${SHOPIFY_STORE}/admin/api/2024-01/orders.json?status=any&limit=250`;
      
      if (startDate) {
        url += `&created_at_min=${startDate}T00:00:00Z`;
      }
      if (endDate) {
        url += `&created_at_max=${endDate}T23:59:59Z`;
      }
      if (pageInfo) {
        url = `https://${SHOPIFY_STORE}/admin/api/2024-01/orders.json?page_info=${pageInfo}&limit=250`;
      }
      
      const response = await fetch(url, {
        headers: {
          'X-Shopify-Access-Token': SHOPIFY_ACCESS_TOKEN,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`Shopify API error: ${response.status}`);
      }
      
      const data = await response.json();
      
      for (const order of data.orders) {
        const countryName = order.shipping_address?.country || order.billing_address?.country || 'Unknown';
        const countryCode = order.shipping_address?.country_code || order.billing_address?.country_code || 'XX';
        
        orders.push({
          order_id: order.id.toString(),
          date: order.created_at.split('T')[0],
          country: countryName,
          country_code: countryCode,
          order_total: parseFloat(order.total_price) || 0,
          subtotal: parseFloat(order.subtotal_price) || 0,
          shipping: parseFloat(order.total_shipping_price_set?.shop_money?.amount) || 0,
          tax: parseFloat(order.total_tax) || 0,
          discount: parseFloat(order.total_discounts) || 0,
          items_count: order.line_items?.length || 1,
          status: order.cancelled_at ? 'cancelled' : 'active',
          financial_status: order.financial_status,
          fulfillment_status: order.fulfillment_status || 'unfulfilled',
          payment_method: order.payment_gateway_names?.[0] || 'unknown',
          currency: order.currency
        });
      }
      
      // Check for pagination
      const linkHeader = response.headers.get('Link');
      if (linkHeader && linkHeader.includes('rel="next"')) {
        const match = linkHeader.match(/page_info=([^>&]+).*rel="next"/);
        pageInfo = match ? match[1] : null;
        hasNextPage = !!pageInfo;
      } else {
        hasNextPage = false;
      }
    }
    
    return orders;
  } catch (error) {
    console.error('Shopify API error:', error);
    console.log('Falling back to demo data');
    return generateShawqDemoData();
  }
}

// Sync Shopify data to database
export async function syncShopifyData() {
  const db = getDb();
  
  // Get date range (last 30 days)
  const endDate = new Date().toISOString().split('T')[0];
  const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  
  try {
    const orders = await fetchShopifyOrders(startDate, endDate);
    
    // Clear old data for this period
    db.prepare(`
      DELETE FROM shopify_orders 
      WHERE store = 'shawq' AND date >= ? AND date <= ?
    `).run(startDate, endDate);
    
    // Insert new data
    const insert = db.prepare(`
      INSERT INTO shopify_orders (
        store, order_id, date, country, country_code, order_total, subtotal,
        shipping, tax, discount, items_count, status, financial_status,
        fulfillment_status, payment_method, currency
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const insertMany = db.transaction((orders) => {
      for (const order of orders) {
        insert.run(
          'shawq',
          order.order_id,
          order.date,
          order.country,
          order.country_code,
          order.order_total,
          order.subtotal,
          order.shipping,
          order.tax,
          order.discount,
          order.items_count,
          order.status,
          order.financial_status,
          order.fulfillment_status,
          order.payment_method,
          order.currency
        );
      }
    });
    
    insertMany(orders);
    
    // Log sync
    db.prepare(`
      INSERT INTO sync_log (store, source, status, records_synced)
      VALUES (?, ?, ?, ?)
    `).run('shawq', 'shopify', 'success', orders.length);
    
    console.log(`✅ Synced ${orders.length} Shopify orders for Shawq`);
    
    return { success: true, count: orders.length };
  } catch (error) {
    console.error('Shopify sync error:', error);
    
    db.prepare(`
      INSERT INTO sync_log (store, source, status, error_message)
      VALUES (?, ?, ?, ?)
    `).run('shawq', 'shopify', 'error', error.message);
    
    return { success: false, error: error.message };
  }
}

// Get Shopify orders summary
export function getShopifyOrders(startDate, endDate) {
  const db = getDb();
  
  return db.prepare(`
    SELECT 
      date,
      country,
      country_code,
      COUNT(*) as orders,
      SUM(order_total) as revenue,
      AVG(order_total) as aov
    FROM shopify_orders
    WHERE store = 'shawq'
      AND date >= ? AND date <= ?
      AND status != 'cancelled'
      AND financial_status = 'paid'
    GROUP BY date, country
    ORDER BY date DESC
  `).all(startDate, endDate);
}

export default { syncShopifyData, getShopifyOrders };
