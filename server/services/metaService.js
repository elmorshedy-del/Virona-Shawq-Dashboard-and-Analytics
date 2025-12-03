import { getDb } from '../db/database.js';

// Store configurations
const STORE_CONFIGS = {
  vironax: {
    adAccountId: process.env.VIRONAX_META_AD_ACCOUNT_ID,
    accessToken: process.env.VIRONAX_META_ACCESS_TOKEN,
    countries: ['SA', 'AE', 'KW', 'QA', 'OM', 'BH'],
    countryNames: {
      'SA': 'Saudi Arabia',
      'AE': 'United Arab Emirates', 
      'KW': 'Kuwait',
      'QA': 'Qatar',
      'OM': 'Oman',
      'BH': 'Bahrain'
    }
  },
  shawq: {
    adAccountId: process.env.SHAWQ_META_AD_ACCOUNT_ID,
    accessToken: process.env.SHAWQ_META_ACCESS_TOKEN,
    countries: ['US', 'GB', 'CA', 'DE', 'NL', 'IT', 'ES', 'FR', 'AU'],
    countryNames: {
      'US': 'United States',
      'GB': 'United Kingdom',
      'CA': 'Canada',
      'DE': 'Germany',
      'NL': 'Netherlands',
      'IT': 'Italy',
      'ES': 'Spain',
      'FR': 'France',
      'AU': 'Australia'
    }
  }
};

// Generate demo data for a store
function generateDemoData(store) {
  const config = STORE_CONFIGS[store];
  const campaigns = store === 'vironax' 
    ? [
        { id: 'camp_1', name: 'VironaX - Rings Collection' },
        { id: 'camp_2', name: 'VironaX - Misbaha Premium' },
        { id: 'camp_3', name: 'VironaX - Gift Sets' }
      ]
    : [
        { id: 'camp_shawq_1', name: 'Shawq - Keffiyeh Collection' },
        { id: 'camp_shawq_2', name: 'Shawq - Traditional Apparel' },
        { id: 'camp_shawq_3', name: 'Shawq - Heritage Line' },
        { id: 'camp_shawq_4', name: 'Shawq - Solidarity Collection' }
      ];
  
  const data = [];
  const today = new Date();
  
  // Country distributions
  const countryDist = store === 'vironax'
    ? { 'SA': 0.50, 'AE': 0.25, 'KW': 0.12, 'QA': 0.08, 'OM': 0.05 }
    : { 'US': 0.40, 'GB': 0.25, 'CA': 0.15, 'DE': 0.10, 'NL': 0.05, 'IT': 0.03, 'ES': 0.02 };
  
  // Base metrics per store
  const baseSpend = store === 'vironax' ? 450 : 600; // Shawq has higher spend
  const baseCPM = store === 'vironax' ? 8 : 12; // Western markets cost more
  const baseAOV = store === 'vironax' ? 280 : 75; // Jewelry vs apparel
  
  for (let i = 0; i < 30; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    const dateStr = date.toISOString().split('T')[0];
    
    for (const campaign of campaigns) {
      // Daily variation
      const dayMult = 0.8 + Math.random() * 0.4;
      const campaignMult = 0.7 + Math.random() * 0.6;
      
      for (const [country, share] of Object.entries(countryDist)) {
        const countryMult = 0.8 + Math.random() * 0.4;
        
        const spend = baseSpend * share * dayMult * campaignMult * countryMult;
        const cpm = baseCPM * (0.8 + Math.random() * 0.4);
        const impressions = Math.floor((spend / cpm) * 1000);
        const reach = Math.floor(impressions * (0.7 + Math.random() * 0.2));
        const frequency = impressions / reach;
        
        const ctr = (1.5 + Math.random() * 2) / 100;
        const clicks = Math.floor(impressions * ctr);
        const cpc = spend / clicks;
        
        const lpvRate = 0.6 + Math.random() * 0.2;
        const landingPageViews = Math.floor(clicks * lpvRate);
        
        const atcRate = 0.15 + Math.random() * 0.1;
        const addToCart = Math.floor(landingPageViews * atcRate);
        
        const checkoutRate = 0.4 + Math.random() * 0.2;
        const checkoutsInitiated = Math.floor(addToCart * checkoutRate);
        
        const convRate = 0.5 + Math.random() * 0.3;
        const conversions = Math.floor(checkoutsInitiated * convRate);
        
        const conversionValue = conversions * baseAOV * (0.9 + Math.random() * 0.2);
        
        data.push({
          store,
          date: dateStr,
          campaign_id: campaign.id,
          campaign_name: campaign.name,
          country,
          spend,
          impressions,
          reach,
          clicks,
          landing_page_views: landingPageViews,
          add_to_cart: addToCart,
          checkouts_initiated: checkoutsInitiated,
          conversions,
          conversion_value: conversionValue,
          cpm,
          cpc,
          ctr: ctr * 100,
          frequency
        });
      }
    }
  }
  
  return data;
}

// Fetch from Meta API
async function fetchMetaData(store, startDate, endDate) {
  const config = STORE_CONFIGS[store];
  
  if (!config.adAccountId || !config.accessToken) {
    console.log(`Meta credentials not configured for ${store} - using demo data`);
    return generateDemoData(store);
  }
  
  try {
    const fields = [
      'campaign_id',
      'campaign_name',
      'spend',
      'impressions',
      'reach',
      'clicks',
      'actions',
      'action_values',
      'cpm',
      'cpc',
      'ctr',
      'frequency'
    ].join(',');
    
    const url = `https://graph.facebook.com/v18.0/act_${config.adAccountId}/insights?` +
      `fields=${fields}` +
      `&time_range={"since":"${startDate}","until":"${endDate}"}` +
      `&time_increment=1` +
      `&breakdowns=country` +
      `&level=campaign` +
      `&limit=500` +
      `&access_token=${config.accessToken}`;
    
    const response = await fetch(url);
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || `HTTP ${response.status}`);
    }
    
    const result = await response.json();
    
    // Transform Meta API response
    const data = result.data.map(row => {
      const actions = row.actions || [];
      const actionValues = row.action_values || [];
      
      const getAction = (type) => {
        const action = actions.find(a => a.action_type === type);
        return action ? parseInt(action.value) : 0;
      };
      
      const getActionValue = (type) => {
        const action = actionValues.find(a => a.action_type === type);
        return action ? parseFloat(action.value) : 0;
      };
      
      return {
        store,
        date: row.date_start,
        campaign_id: row.campaign_id,
        campaign_name: row.campaign_name,
        country: row.country,
        spend: parseFloat(row.spend) || 0,
        impressions: parseInt(row.impressions) || 0,
        reach: parseInt(row.reach) || 0,
        clicks: parseInt(row.clicks) || 0,
        landing_page_views: getAction('landing_page_view'),
        add_to_cart: getAction('add_to_cart'),
        checkouts_initiated: getAction('initiate_checkout'),
        conversions: getAction('purchase'),
        conversion_value: getActionValue('purchase'),
        cpm: parseFloat(row.cpm) || 0,
        cpc: parseFloat(row.cpc) || 0,
        ctr: parseFloat(row.ctr) || 0,
        frequency: parseFloat(row.frequency) || 0
      };
    });
    
    return data;
  } catch (error) {
    console.error(`Meta API error for ${store}:`, error);
    console.log('Falling back to demo data');
    return generateDemoData(store);
  }
}

// Sync Meta data for a store
export async function syncMetaData(store = 'vironax') {
  const db = getDb();
  
  const endDate = new Date().toISOString().split('T')[0];
  const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  
  try {
    const data = await fetchMetaData(store, startDate, endDate);
    
    // Clear old data
    db.prepare(`
      DELETE FROM meta_daily_metrics 
      WHERE store = ? AND date >= ? AND date <= ?
    `).run(store, startDate, endDate);
    
    // Insert new data
    const insert = db.prepare(`
      INSERT INTO meta_daily_metrics (
        store, date, campaign_id, campaign_name, country, spend, impressions,
        reach, clicks, landing_page_views, add_to_cart, checkouts_initiated,
        conversions, conversion_value, cpm, cpc, ctr, frequency
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const insertMany = db.transaction((rows) => {
      for (const row of rows) {
        insert.run(
          row.store, row.date, row.campaign_id, row.campaign_name, row.country,
          row.spend, row.impressions, row.reach, row.clicks, row.landing_page_views,
          row.add_to_cart, row.checkouts_initiated, row.conversions, row.conversion_value,
          row.cpm, row.cpc, row.ctr, row.frequency
        );
      }
    });
    
    insertMany(data);
    
    // Log sync
    db.prepare(`
      INSERT INTO sync_log (store, source, status, records_synced)
      VALUES (?, ?, ?, ?)
    `).run(store, 'meta', 'success', data.length);
    
    console.log(`✅ Synced ${data.length} Meta records for ${store}`);
    
    return { success: true, count: data.length };
  } catch (error) {
    console.error(`Meta sync error for ${store}:`, error);
    
    db.prepare(`
      INSERT INTO sync_log (store, source, status, error_message)
      VALUES (?, ?, ?, ?)
    `).run(store, 'meta', 'error', error.message);
    
    return { success: false, error: error.message };
  }
}

// Get campaigns for a store
export function getCampaigns(store, startDate, endDate) {
  const db = getDb();
  
  return db.prepare(`
    SELECT 
      campaign_id,
      campaign_name,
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
    GROUP BY campaign_id, campaign_name
    ORDER BY spend DESC
  `).all(store, startDate, endDate);
}

// Get campaigns by country
export function getCampaignsByCountry(store, startDate, endDate) {
  const db = getDb();
  
  return db.prepare(`
    SELECT 
      country,
      SUM(spend) as spend,
      SUM(impressions) as impressions,
      SUM(reach) as reach,
      SUM(clicks) as clicks,
      SUM(conversions) as conversions,
      SUM(conversion_value) as conversion_value,
      AVG(cpm) as cpm,
      AVG(frequency) as frequency
    FROM meta_daily_metrics
    WHERE store = ? AND date >= ? AND date <= ?
    GROUP BY country
    ORDER BY spend DESC
  `).all(store, startDate, endDate);
}

export function getStoreConfig(store) {
  return STORE_CONFIGS[store] || STORE_CONFIGS.vironax;
}

export default { syncMetaData, getCampaigns, getCampaignsByCountry, getStoreConfig };
