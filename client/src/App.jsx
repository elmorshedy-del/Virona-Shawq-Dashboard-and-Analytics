import React, { useState, useEffect } from 'react';
import {
  LineChart, Line, BarChart, Bar, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart
} from 'recharts';
import {
  Store, TrendingUp, TrendingDown, DollarSign, ShoppingCart, Users, Target,
  RefreshCw, Calendar, ChevronDown, AlertTriangle, CheckCircle, XCircle,
  Eye, BarChart3, Zap, Globe, Plus, Trash2, Download
} from 'lucide-react';

// Store configurations
const STORES = {
  vironax: {
    name: 'VironaX',
    tagline: "Men's Jewelry",
    color: 'indigo',
    bgGradient: 'from-indigo-500 to-purple-600',
    countries: ['SA', 'AE', 'KW', 'QA', 'OM'],
    currency: 'SAR',
    ecommerce: 'Salla'
  },
  shawq: {
    name: 'Shawq',
    tagline: 'Palestinian & Syrian Apparel',
    color: 'emerald',
    bgGradient: 'from-emerald-500 to-teal-600',
    countries: ['US', 'GB', 'CA', 'DE', 'NL', 'IT', 'ES'],
    currency: 'USD',
    ecommerce: 'Shopify'
  }
};

// Formatters
const formatCurrency = (value, store = 'vironax') => {
  if (value === null || value === undefined) return '-';
  const currency = STORES[store]?.currency || 'USD';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(value);
};

const formatNumber = (value) => {
  if (value === null || value === undefined) return '-';
  return new Intl.NumberFormat('en-US').format(Math.round(value));
};

const formatPercent = (value) => {
  if (value === null || value === undefined) return '-';
  return `${value.toFixed(1)}%`;
};

const formatDecimal = (value, decimals = 2) => {
  if (value === null || value === undefined) return '-';
  return value.toFixed(decimals);
};

// KPI Card Component
const KPICard = ({ title, value, trend, trendValue, icon: Icon, color, onClick, sparkData }) => {
  const isPositive = trendValue >= 0;
  const TrendIcon = isPositive ? TrendingUp : TrendingDown;
  
  return (
    <div 
      className={`bg-white rounded-xl p-5 shadow-sm border border-gray-100 kpi-card`}
      onClick={onClick}
    >
      <div className="flex justify-between items-start mb-3">
        <div className={`p-2 rounded-lg bg-${color}-100`}>
          <Icon className={`w-5 h-5 text-${color}-600`} />
        </div>
        {trend && (
          <div className={`flex items-center gap-1 text-xs ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
            <TrendIcon className="w-3 h-3" />
            <span>{formatPercent(Math.abs(trendValue))}</span>
          </div>
        )}
      </div>
      <div className="text-2xl font-bold text-gray-900 mb-1">{value}</div>
      <div className="text-sm text-gray-500">{title}</div>
      {sparkData && sparkData.length > 0 && (
        <div className="mt-3 h-10">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkData}>
              <Area 
                type="monotone" 
                dataKey="value" 
                stroke={`var(--${color}-500, #6366f1)`}
                fill={`var(--${color}-100, #e0e7ff)`}
                strokeWidth={1.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

// Status Badge
const StatusBadge = ({ status }) => {
  const styles = {
    healthy: 'badge-healthy',
    warning: 'badge-warning',
    critical: 'badge-critical'
  };
  
  const icons = {
    healthy: CheckCircle,
    warning: AlertTriangle,
    critical: XCircle
  };
  
  const Icon = icons[status] || AlertTriangle;
  
  return (
    <span className={styles[status] || styles.warning}>
      <Icon className="w-3 h-3 inline mr-1" />
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
};

// Main App
export default function App() {
  const [activeStore, setActiveStore] = useState('vironax');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [data, setData] = useState(null);
  const [dateRange, setDateRange] = useState({ days: 30 });
  const [breakdown, setBreakdown] = useState('none');
  const [manualOrders, setManualOrders] = useState([]);
  const [newOrder, setNewOrder] = useState({
    date: new Date().toISOString().split('T')[0],
    country: '',
    orders_count: 1,
    revenue: '',
    source: 'whatsapp',
    notes: ''
  });

  const storeConfig = STORES[activeStore];

  // Calculate date range
  const getDateParams = () => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - (dateRange.days || 30));
    return {
      startDate: start.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0]
    };
  };

  // Fetch dashboard data
  const fetchData = async () => {
    setLoading(true);
    try {
      const { startDate, endDate } = getDateParams();
      const res = await fetch(`/api/analytics/dashboard?store=${activeStore}&startDate=${startDate}&endDate=${endDate}`);
      const json = await res.json();
      setData(json);
    } catch (error) {
      console.error('Fetch error:', error);
    }
    setLoading(false);
  };

  // Fetch manual orders
  const fetchManualOrders = async () => {
    try {
      const { startDate, endDate } = getDateParams();
      const res = await fetch(`/api/manual?store=${activeStore}&startDate=${startDate}&endDate=${endDate}`);
      const json = await res.json();
      setManualOrders(json.orders || []);
    } catch (error) {
      console.error('Fetch manual orders error:', error);
    }
  };

  // Sync data
  const handleSync = async () => {
    setSyncing(true);
    try {
      await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ store: activeStore })
      });
      await fetchData();
    } catch (error) {
      console.error('Sync error:', error);
    }
    setSyncing(false);
  };

  // Add manual order
  const handleAddOrder = async () => {
    if (!newOrder.country || !newOrder.revenue) return;
    
    try {
      await fetch('/api/manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...newOrder, store: activeStore })
      });
      setNewOrder({
        date: new Date().toISOString().split('T')[0],
        country: '',
        orders_count: 1,
        revenue: '',
        source: 'whatsapp',
        notes: ''
      });
      fetchManualOrders();
      fetchData();
    } catch (error) {
      console.error('Add order error:', error);
    }
  };

  // Delete manual order
  const handleDeleteOrder = async (id) => {
    try {
      await fetch(`/api/manual/${id}`, { method: 'DELETE' });
      fetchManualOrders();
      fetchData();
    } catch (error) {
      console.error('Delete error:', error);
    }
  };

  // Bulk delete
  const handleBulkDelete = async (scope) => {
    if (!confirm(`Delete all ${scope} manual orders for ${storeConfig.name}?`)) return;
    
    try {
      await fetch('/api/manual/delete-bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ store: activeStore, scope })
      });
      fetchManualOrders();
      fetchData();
    } catch (error) {
      console.error('Bulk delete error:', error);
    }
  };

  // Effects
  useEffect(() => {
    fetchData();
    fetchManualOrders();
  }, [activeStore, dateRange]);

  // Render loading
  if (loading && !data) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-gray-400 mb-3" />
          <p className="text-gray-500">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  const overview = data?.overview || {};
  const trends = data?.trends || [];
  const campaigns = data?.campaigns || [];
  const countries = data?.countries || [];
  const diagnostics = data?.diagnostics || {};
  const efficiency = data?.efficiency || {};

  // Prepare sparkline data
  const spendSpark = trends.slice(-14).map(d => ({ value: d.spend }));
  const ordersSpark = trends.slice(-14).map(d => ({ value: d.orders }));
  const revenueSpark = trends.slice(-14).map(d => ({ value: d.revenue }));
  const roasSpark = trends.slice(-14).map(d => ({ value: d.roas }));

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className={`bg-gradient-to-r ${storeConfig.bgGradient} text-white shadow-lg`}>
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            {/* Store Selector */}
            <div className="flex items-center gap-4">
              <div className="relative">
                <select
                  value={activeStore}
                  onChange={(e) => setActiveStore(e.target.value)}
                  className="store-selector appearance-none bg-white/20 text-white pl-10 pr-10 py-2 rounded-lg font-semibold cursor-pointer focus:outline-none"
                >
                  <option value="vironax" className="text-gray-900">VironaX</option>
                  <option value="shawq" className="text-gray-900">Shawq</option>
                </select>
                <Store className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" />
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4" />
              </div>
              <div className="hidden sm:block">
                <p className="text-white/80 text-sm">{storeConfig.tagline}</p>
                <p className="text-white/60 text-xs">{storeConfig.ecommerce} • {storeConfig.currency}</p>
              </div>
            </div>

            {/* Date Range & Sync */}
            <div className="flex items-center gap-3">
              <select
                value={dateRange.days}
                onChange={(e) => setDateRange({ days: parseInt(e.target.value) })}
                className="bg-white/20 text-white px-3 py-2 rounded-lg text-sm focus:outline-none"
              >
                <option value={7} className="text-gray-900">Last 7 days</option>
                <option value={14} className="text-gray-900">Last 14 days</option>
                <option value={30} className="text-gray-900">Last 30 days</option>
                <option value={60} className="text-gray-900">Last 60 days</option>
                <option value={90} className="text-gray-900">Last 90 days</option>
              </select>
              <button
                onClick={handleSync}
                disabled={syncing}
                className="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{syncing ? 'Syncing...' : 'Refresh'}</span>
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mt-4">
            {['dashboard', 'efficiency', 'manual'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-t-lg text-sm font-medium transition-colors ${
                  activeTab === tab
                    ? 'bg-white text-gray-900'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
              >
                {tab === 'dashboard' && <><BarChart3 className="w-4 h-4 inline mr-2" />Dashboard</>}
                {tab === 'efficiency' && <><Zap className="w-4 h-4 inline mr-2" />Budget Efficiency</>}
                {tab === 'manual' && <><Plus className="w-4 h-4 inline mr-2" />Manual Data</>}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        {/* Dashboard Tab */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6 animate-fadeIn">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <KPICard
                title="Ad Spend"
                value={formatCurrency(overview.spend, activeStore)}
                icon={DollarSign}
                color="blue"
                sparkData={spendSpark}
              />
              <KPICard
                title="Orders"
                value={formatNumber(overview.orders)}
                icon={ShoppingCart}
                color="green"
                sparkData={ordersSpark}
              />
              <KPICard
                title="Revenue"
                value={formatCurrency(overview.revenue, activeStore)}
                icon={Target}
                color="purple"
                sparkData={revenueSpark}
              />
              <KPICard
                title="AOV"
                value={formatCurrency(overview.aov, activeStore)}
                icon={Users}
                color="orange"
              />
              <KPICard
                title="CAC"
                value={formatCurrency(overview.cac, activeStore)}
                icon={TrendingDown}
                color="red"
              />
              <KPICard
                title="ROAS"
                value={`${formatDecimal(overview.roas)}x`}
                icon={TrendingUp}
                color="indigo"
                sparkData={roasSpark}
              />
            </div>

            {/* Charts Row */}
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Revenue & Spend Trend */}
              <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
                <h3 className="font-semibold text-gray-900 mb-4">Revenue vs Spend</h3>
                <ResponsiveContainer width="100%" height={250}>
                  <ComposedChart data={trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => d.slice(5)} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                    <Tooltip 
                      contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb' }}
                      formatter={(value, name) => [formatCurrency(value, activeStore), name]}
                    />
                    <Legend />
                    <Bar yAxisId="left" dataKey="spend" name="Spend" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    <Line yAxisId="right" type="monotone" dataKey="revenue" name="Revenue" stroke="#22c55e" strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              {/* ROAS & CAC Trend */}
              <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
                <h3 className="font-semibold text-gray-900 mb-4">ROAS & CAC Trend</h3>
                <ResponsiveContainer width="100%" height={250}>
                  <ComposedChart data={trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => d.slice(5)} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                    <Tooltip 
                      contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb' }}
                      formatter={(value, name) => [
                        name === 'ROAS' ? `${formatDecimal(value)}x` : formatCurrency(value, activeStore),
                        name
                      ]}
                    />
                    <Legend />
                    <Line yAxisId="left" type="monotone" dataKey="roas" name="ROAS" stroke="#6366f1" strokeWidth={2} dot={false} />
                    <Line yAxisId="right" type="monotone" dataKey="cac" name="CAC" stroke="#ef4444" strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Campaigns Table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100">
              <div className="p-5 border-b border-gray-100 flex justify-between items-center">
                <h3 className="font-semibold text-gray-900">Campaigns</h3>
                <select
                  value={breakdown}
                  onChange={(e) => setBreakdown(e.target.value)}
                  className="text-sm border rounded-lg px-3 py-1.5"
                >
                  <option value="none">No Breakdown</option>
                  <option value="country">By Country</option>
                </select>
              </div>
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Campaign</th>
                      <th className="text-right">Spend</th>
                      <th className="text-right">ROAS</th>
                      <th className="text-right">CAC</th>
                      <th className="text-right">Impressions</th>
                      <th className="text-right">Clicks</th>
                      <th className="text-right">CTR</th>
                      <th className="text-right">Conversions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {campaigns.map((c, i) => (
                      <tr key={i}>
                        <td className="font-medium">{c.campaign_name}</td>
                        <td className="text-right">{formatCurrency(c.spend, activeStore)}</td>
                        <td className="text-right">
                          <span className={c.roas >= 2 ? 'text-green-600 font-medium' : c.roas < 1 ? 'text-red-600' : ''}>
                            {formatDecimal(c.roas)}x
                          </span>
                        </td>
                        <td className="text-right">{formatCurrency(c.cac, activeStore)}</td>
                        <td className="text-right text-gray-500">{formatNumber(c.impressions)}</td>
                        <td className="text-right text-gray-500">{formatNumber(c.clicks)}</td>
                        <td className="text-right text-gray-500">{formatPercent(c.ctr)}</td>
                        <td className="text-right font-medium">{formatNumber(c.conversions)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Countries & Diagnostics */}
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Countries */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100">
                <div className="p-5 border-b border-gray-100">
                  <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <Globe className="w-4 h-4" />
                    Countries
                  </h3>
                </div>
                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th>Country</th>
                        <th className="text-right">Spend</th>
                        <th className="text-right">Orders</th>
                        <th className="text-right">Revenue</th>
                        <th className="text-right">ROAS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {countries.map((c, i) => (
                        <tr key={i}>
                          <td className="font-medium">{c.country_name || c.country}</td>
                          <td className="text-right">{formatCurrency(c.spend, activeStore)}</td>
                          <td className="text-right">{formatNumber(c.orders)}</td>
                          <td className="text-right">{formatCurrency(c.revenue, activeStore)}</td>
                          <td className="text-right">
                            <span className={c.roas >= 2 ? 'text-green-600 font-medium' : c.roas < 1 ? 'text-red-600' : ''}>
                              {formatDecimal(c.roas)}x
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Diagnostics */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100">
                <div className="p-5 border-b border-gray-100">
                  <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    Funnel Diagnostics
                  </h3>
                </div>
                <div className="p-5 space-y-4">
                  {diagnostics.diagnostics?.length > 0 ? (
                    diagnostics.diagnostics.map((d, i) => (
                      <div key={i} className={`p-4 rounded-lg ${
                        d.type === 'critical' ? 'bg-red-50 border border-red-200' : 'bg-yellow-50 border border-yellow-200'
                      }`}>
                        <div className="flex items-start gap-3">
                          {d.type === 'critical' ? (
                            <XCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                          ) : (
                            <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0" />
                          )}
                          <div>
                            <p className={`font-medium ${d.type === 'critical' ? 'text-red-900' : 'text-yellow-900'}`}>
                              {d.message}
                            </p>
                            <p className="text-sm mt-1 text-gray-600">{d.recommendation}</p>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 rounded-lg bg-green-50 border border-green-200">
                      <div className="flex items-center gap-3">
                        <CheckCircle className="w-5 h-5 text-green-600" />
                        <p className="text-green-900 font-medium">All funnel metrics look healthy!</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Efficiency Tab */}
        {activeTab === 'efficiency' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Efficiency Status Cards */}
            <div className="grid md:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
                <div className="flex justify-between items-start mb-3">
                  <h4 className="text-sm text-gray-500">Overall Status</h4>
                  <StatusBadge status={efficiency.status || 'healthy'} />
                </div>
                <p className="text-sm text-gray-700">{efficiency.message || 'No issues detected'}</p>
              </div>
              <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
                <h4 className="text-sm text-gray-500 mb-2">Marginal CAC</h4>
                <div className="text-2xl font-bold text-gray-900">
                  {formatCurrency(efficiency.marginal_cac, activeStore)}
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  vs {formatCurrency(efficiency.avg_cac, activeStore)} average
                </p>
              </div>
              <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
                <h4 className="text-sm text-gray-500 mb-2">Efficiency Ratio</h4>
                <div className="text-2xl font-bold text-gray-900">
                  {formatDecimal(efficiency.efficiency_ratio)}
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  {efficiency.efficiency_ratio >= 0.85 ? 'Good efficiency' : 
                   efficiency.efficiency_ratio >= 0.7 ? 'Moderate pressure' : 'High pressure'}
                </p>
              </div>
            </div>

            {/* Efficiency Chart */}
            <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
              <h3 className="font-semibold text-gray-900 mb-4">CAC Trend (Daily vs Marginal)</h3>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={efficiency.daily || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => d.slice(5)} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip 
                    contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb' }}
                    formatter={(value) => formatCurrency(value, activeStore)}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="cac" name="Daily CAC" stroke="#6366f1" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="marginal_cac" name="Marginal CAC" stroke="#ef4444" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="avg_cac" name="Rolling Avg" stroke="#22c55e" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Manual Data Tab */}
        {activeTab === 'manual' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Add Order Form */}
            <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
              <h3 className="font-semibold text-gray-900 mb-4">Add WhatsApp Order</h3>
              <div className="grid md:grid-cols-6 gap-4">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Date</label>
                  <input
                    type="date"
                    value={newOrder.date}
                    onChange={(e) => setNewOrder({ ...newOrder, date: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Country</label>
                  <select
                    value={newOrder.country}
                    onChange={(e) => setNewOrder({ ...newOrder, country: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="">Select...</option>
                    {storeConfig.countries.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Orders</label>
                  <input
                    type="number"
                    value={newOrder.orders_count}
                    onChange={(e) => setNewOrder({ ...newOrder, orders_count: parseInt(e.target.value) })}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    min="1"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Revenue ({storeConfig.currency})</label>
                  <input
                    type="number"
                    value={newOrder.revenue}
                    onChange={(e) => setNewOrder({ ...newOrder, revenue: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Notes</label>
                  <input
                    type="text"
                    value={newOrder.notes}
                    onChange={(e) => setNewOrder({ ...newOrder, notes: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    placeholder="Optional"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    onClick={handleAddOrder}
                    className={`w-full bg-${storeConfig.color}-600 hover:bg-${storeConfig.color}-700 text-white px-4 py-2 rounded-lg flex items-center justify-center gap-2 transition-colors`}
                  >
                    <Plus className="w-4 h-4" />
                    Add
                  </button>
                </div>
              </div>
            </div>

            {/* Bulk Delete */}
            <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
              <h3 className="font-semibold text-gray-900 mb-4">Bulk Delete</h3>
              <div className="flex flex-wrap gap-2">
                {['day', 'week', 'month', 'year', 'all'].map((scope) => (
                  <button
                    key={scope}
                    onClick={() => handleBulkDelete(scope)}
                    className="px-4 py-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 text-sm"
                  >
                    <Trash2 className="w-4 h-4 inline mr-1" />
                    Delete {scope}
                  </button>
                ))}
              </div>
            </div>

            {/* Orders List */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100">
              <div className="p-5 border-b border-gray-100">
                <h3 className="font-semibold text-gray-900">
                  Manual Orders ({manualOrders.length})
                </h3>
              </div>
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Country</th>
                      <th className="text-right">Orders</th>
                      <th className="text-right">Revenue</th>
                      <th>Notes</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {manualOrders.length > 0 ? (
                      manualOrders.map((order) => (
                        <tr key={order.id}>
                          <td>{order.date}</td>
                          <td>{order.country}</td>
                          <td className="text-right">{order.orders_count}</td>
                          <td className="text-right">{formatCurrency(order.revenue, activeStore)}</td>
                          <td className="text-gray-500">{order.notes || '-'}</td>
                          <td>
                            <button
                              onClick={() => handleDeleteOrder(order.id)}
                              className="text-red-500 hover:text-red-700"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="text-center text-gray-500 py-8">
                          No manual orders yet
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
