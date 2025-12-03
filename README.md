# Multi-Store Campaign Dashboard

A comprehensive analytics dashboard that supports multiple stores with different e-commerce platforms.

## Stores

| Store | E-commerce | Markets | Products |
|-------|------------|---------|----------|
| **VironaX** | Salla | GCC (SA, AE, KW, QA, OM) | Men's Jewelry |
| **Shawq** | Shopify | Western (US, UK, CA, DE, NL) | Palestinian/Syrian Apparel |

## Features

- **Store Selector**: Switch between stores with one click
- **KPI Dashboard**: Spend, Orders, Revenue, AOV, CAC, ROAS with sparklines
- **Campaign Analytics**: Full funnel metrics (impressions → clicks → ATC → checkout → purchase)
- **Country Breakdown**: Performance by market combining Meta + e-commerce + manual data
- **Budget Efficiency**: Marginal CAC analysis, diminishing returns detection
- **Funnel Diagnostics**: Automatic issue detection with recommendations
- **Manual Orders**: Enter WhatsApp/offline orders per store

## Quick Deploy (Railway)

### 1. Push to GitHub

```bash
# Clone this repo or upload files
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/multistore-dashboard.git
git push -u origin main
```

### 2. Deploy on Railway

1. Go to [railway.app](https://railway.app)
2. New Project → Deploy from GitHub → Select your repo
3. Add environment variables (see below)
4. Wait for deploy → Generate Domain

### 3. Environment Variables

Add these in Railway's Variables tab:

```
# VironaX
VIRONAX_META_AD_ACCOUNT_ID=your_id
VIRONAX_META_ACCESS_TOKEN=your_token
VIRONAX_SALLA_ACCESS_TOKEN=your_token

# Shawq
SHAWQ_META_AD_ACCOUNT_ID=1026963365133388
SHAWQ_META_ACCESS_TOKEN=your_token
SHAWQ_SHOPIFY_STORE=shawqq.myshopify.com
SHAWQ_SHOPIFY_ACCESS_TOKEN=your_token
```

**Note**: If you don't add credentials, the dashboard runs with demo data.

## Local Development

### Prerequisites
- Node.js 18+
- npm

### Setup

```bash
# Install all dependencies
npm run install:all

# Build frontend
npm run build

# Start server
npm start
```

Or for development with hot reload:

```bash
# Terminal 1: Backend
npm run dev

# Terminal 2: Frontend
npm run dev:client
```

### Access
- Frontend: http://localhost:3000
- API: http://localhost:5000

## API Endpoints

All endpoints accept `?store=vironax` or `?store=shawq` parameter.

| Endpoint | Description |
|----------|-------------|
| `GET /api/stores` | List available stores |
| `GET /api/analytics/dashboard` | All dashboard data |
| `GET /api/analytics/overview` | KPI summary |
| `GET /api/analytics/trends` | Daily time series |
| `GET /api/analytics/campaigns` | Campaign metrics |
| `GET /api/analytics/countries` | Country breakdown |
| `GET /api/analytics/efficiency` | Budget efficiency analysis |
| `GET /api/analytics/diagnostics` | Funnel diagnostics |
| `GET /api/manual` | Get manual orders |
| `POST /api/manual` | Add manual order |
| `DELETE /api/manual/:id` | Delete manual order |
| `POST /api/sync` | Trigger data sync |

## Getting API Credentials

### Meta Marketing API
1. Go to [developers.facebook.com](https://developers.facebook.com)
2. Create App → Business → Marketing API
3. Add Marketing API product
4. Create System User → Generate Token
5. Note: VironaX and Shawq use **different** ad accounts

### Salla API (VironaX)
1. Go to Salla Partners dashboard
2. Settings → API → Generate Access Token
3. Required scopes: orders.read

### Shopify API (Shawq)
1. Go to Shopify Admin → Apps → Develop apps
2. Create app → Configure Admin API scopes
3. Required: read_orders
4. Install app → Get Admin API access token

## Data Sync

- **Automatic**: Every hour via cron job
- **Manual**: Click "Refresh" button in dashboard
- **On startup**: Initial sync when server starts

## Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, Recharts
- **Backend**: Node.js, Express
- **Database**: SQLite (better-sqlite3)
- **APIs**: Meta Marketing API, Salla API, Shopify Admin API

## File Structure

```
├── client/
│   ├── src/
│   │   ├── App.jsx          # Main dashboard component
│   │   ├── main.jsx         # React entry
│   │   └── index.css        # Tailwind styles
│   └── package.json
├── server/
│   ├── db/
│   │   └── database.js      # SQLite setup
│   ├── routes/
│   │   ├── analytics.js     # Dashboard endpoints
│   │   ├── manual.js        # Manual orders CRUD
│   │   ├── meta.js          # Meta API routes
│   │   ├── salla.js         # Salla routes
│   │   └── shopify.js       # Shopify routes
│   ├── services/
│   │   ├── analyticsService.js  # KPIs, efficiency, diagnostics
│   │   ├── metaService.js       # Meta API + demo data
│   │   ├── sallaService.js      # Salla API + demo data
│   │   └── shopifyService.js    # Shopify API + demo data
│   ├── server.js            # Express app
│   └── package.json
├── railway.json             # Railway deploy config
└── package.json             # Root scripts
```

## License

MIT
