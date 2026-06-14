import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { dashboardAPI } from '../utils/api';
import { Users, Receipt, Ticket, MessageSquare, TrendingUp, AlertTriangle, CheckCircle, Zap } from 'lucide-react';

const statusBadge = (s) => {
  const map = { active: 'badge-green', suspended: 'badge-red', expired: 'badge-yellow', pending: 'badge-yellow', paid: 'badge-green', open: 'badge-blue', resolved: 'badge-green' };
  return <span className={`badge ${map[s] || 'badge-gray'}`}>{s}</span>;
};

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [insights, setInsights] = useState([]);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    document.getElementById('page-title').textContent = 'Dashboard';
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      const { data: d } = await dashboardAPI.get();
      setData(d);
    } catch (_) {}
    setLoading(false);
  };

  const loadInsights = async () => {
    setInsightsLoading(true);
    try {
      const { data: d } = await dashboardAPI.getInsights();
      setInsights(d.insights || []);
    } catch (_) {}
    setInsightsLoading(false);
  };

  if (loading) return <div className="loading"><div className="spinner" />Loading dashboard...</div>;
  if (!data) return <div className="empty">Failed to load dashboard</div>;

  const { customers, billing, tickets, sms, revenue_trend, zone_stats, overdue, recent_activity } = data;

  return (
    <div>
      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/customers')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div className="stat-label">Total Customers</div>
              <div className="stat-value">{parseInt(customers.total).toLocaleString()}</div>
              <div className="stat-sub">+{customers.new_this_month} this month</div>
            </div>
            <Users size={20} color="#38bdf8" />
          </div>
        </div>

        <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/billing')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div className="stat-label">Revenue (This Month)</div>
              <div className="stat-value">৳{parseFloat(billing.revenue_this_month || 0).toLocaleString()}</div>
              <div className={`stat-sub ${parseFloat(billing.revenue_this_month) >= parseFloat(billing.revenue_last_month) ? '' : 'danger'}`}>
                vs ৳{parseFloat(billing.revenue_last_month || 0).toLocaleString()} last month
              </div>
            </div>
            <Receipt size={20} color="#22c55e" />
          </div>
        </div>

        <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/tickets')}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div className="stat-label">Open Tickets</div>
              <div className="stat-value" style={{ color: parseInt(tickets.open) > 5 ? '#f59e0b' : '#f1f5f9' }}>
                {tickets.open}
              </div>
              <div className="stat-sub">{tickets.ai_handled_month} AI resolved this month</div>
            </div>
            <Ticket size={20} color="#a78bfa" />
          </div>
        </div>

        <div className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div className="stat-label">Overdue Invoices</div>
              <div className="stat-value" style={{ color: parseInt(overdue.count) > 0 ? '#ef4444' : '#f1f5f9' }}>
                {overdue.count}
              </div>
              <div className="stat-sub warn">৳{parseFloat(overdue.amount || 0).toLocaleString()} total</div>
            </div>
            <AlertTriangle size={20} color="#f59e0b" />
          </div>
        </div>

        <div className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <div>
              <div className="stat-label">Active Connections</div>
              <div className="stat-value">{parseInt(customers.active).toLocaleString()}</div>
              <div className="stat-sub">{Math.round(customers.active / customers.total * 100)}% of total</div>
            </div>
            <CheckCircle size={20} color="#22c55e" />
          </div>
        </div>

        <div className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <div>
              <div className="stat-label">SMS Sent (Month)</div>
              <div className="stat-value">{parseInt(sms.sent || 0).toLocaleString()}</div>
              <div className="stat-sub warn">{sms.failed} failed</div>
            </div>
            <MessageSquare size={20} color="#38bdf8" />
          </div>
        </div>
      </div>

      {/* Charts row */}
      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Revenue Trend (6 months)</span>
            <TrendingUp size={15} color="#22c55e" />
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={revenue_trend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={v => `৳${(v/1000).toFixed(0)}k`} />
              <Tooltip
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8, fontSize: 12 }}
                formatter={(v) => [`৳${parseFloat(v).toLocaleString()}`, 'Revenue']}
              />
              <Line type="monotone" dataKey="revenue" stroke="#38bdf8" strokeWidth={2} dot={{ fill: '#38bdf8', r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="card-title">Zone Customer Distribution</div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={zone_stats}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="active_customers" fill="#22c55e" radius={[3,3,0,0]} name="Active" />
              <Bar dataKey="suspended_customers" fill="#ef4444" radius={[3,3,0,0]} name="Suspended" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* AI Insights */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div className="card-title" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Zap size={15} color="#f59e0b" /> AI Insights
          </div>
          <button className="btn btn-secondary btn-sm" onClick={loadInsights} disabled={insightsLoading}>
            {insightsLoading ? 'Analyzing...' : 'Generate Insights'}
          </button>
        </div>
        {insights.length === 0 && !insightsLoading && (
          <div style={{ color: '#64748b', fontSize: 13 }}>Click "Generate Insights" to get AI-powered analysis of your ISP data.</div>
        )}
        {insights.map((insight, i) => (
          <div key={i} style={{
            display: 'flex', gap: 10, padding: '10px 12px', borderRadius: 8, marginBottom: 8,
            background: insight.type === 'warning' ? 'rgba(239,68,68,.08)' : insight.type === 'success' ? 'rgba(34,197,94,.08)' : 'rgba(56,189,248,.08)',
            border: `1px solid ${insight.type === 'warning' ? '#3f1515' : insight.type === 'success' ? '#0f2d1a' : '#0c2135'}`,
          }}>
            <div style={{ fontSize: 12 }}>{insight.type === 'warning' ? '⚠️' : insight.type === 'success' ? '✅' : 'ℹ️'}</div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 500, color: '#e2e8f0', marginBottom: 2 }}>{insight.title}</div>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>{insight.message}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="card">
        <div className="card-title">Recent Activity</div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Action</th>
                <th>Entity</th>
                <th>Staff</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {recent_activity.slice(0, 10).map((item, i) => (
                <tr key={i}>
                  <td style={{ textTransform: 'capitalize' }}>{item.action.replace(/_/g, ' ')}</td>
                  <td style={{ textTransform: 'capitalize' }}>{item.entity_type}</td>
                  <td>{item.user_name || 'System'}</td>
                  <td style={{ color: '#64748b', fontSize: 12 }}>
                    {new Date(item.created_at).toLocaleString('en-BD', { dateStyle: 'short', timeStyle: 'short' })}
                  </td>
                </tr>
              ))}
              {recent_activity.length === 0 && (
                <tr><td colSpan={4} style={{ textAlign: 'center', color: '#64748b' }}>No activity yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
