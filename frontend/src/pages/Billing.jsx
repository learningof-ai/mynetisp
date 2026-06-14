import React, { useState, useEffect, useCallback } from 'react';
import { invoicesAPI, paymentsAPI } from '../utils/api';
import { PlusCircle } from 'lucide-react';

export default function Billing() {
  const [tab, setTab] = useState('invoices');
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState('');

  useEffect(() => { document.getElementById('page-title').textContent = 'Billing'; }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'invoices') {
        const { data } = await invoicesAPI.list({ status, page, limit: 20 });
        setInvoices(data.invoices); setTotal(data.total);
      } else {
        const [pRes, sRes] = await Promise.all([paymentsAPI.list({ page, limit: 20 }), paymentsAPI.stats()]);
        setPayments(pRes.data.payments); setTotal(pRes.data.total); setStats(sRes.data);
      }
    } catch (_) {}
    setLoading(false);
  }, [tab, status, page]);

  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <div className="page-header">
        <div className="page-heading">Billing</div>
      </div>

      {tab === 'payments' && (
        <div className="stats-grid" style={{ marginBottom: 20 }}>
          {[
            ['This Month', `৳${parseFloat(stats.this_month||0).toLocaleString()}`,'badge-green'],
            ['bKash', `৳${parseFloat(stats.bkash||0).toLocaleString()}`,'badge-purple'],
            ['Nagad', `৳${parseFloat(stats.nagad||0).toLocaleString()}`,'badge-blue'],
            ['Cash', `৳${parseFloat(stats.cash||0).toLocaleString()}`,'badge-yellow'],
          ].map(([l,v,b]) => (
            <div key={l} className="stat-card">
              <div className="stat-label">{l}</div>
              <div className="stat-value" style={{ fontSize: 18 }}>{v}</div>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', gap: 4, marginBottom: 16 }}>
        {['invoices','payments'].map(t => (
          <button key={t} className={`btn ${tab===t?'btn-primary':'btn-secondary'}`} onClick={() => { setTab(t); setPage(1); }} style={{ textTransform: 'capitalize' }}>{t}</button>
        ))}
        {tab === 'invoices' && (
          <select className="filter-input" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }} style={{ marginLeft: 8 }}>
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
          </select>
        )}
      </div>

      {loading ? <div className="loading"><div className="spinner"/>Loading...</div> : (
        <div className="table-wrap">
          {tab === 'invoices' ? (
            <table>
              <thead><tr><th>Invoice #</th><th>Customer</th><th>Amount</th><th>Due Date</th><th>Status</th></tr></thead>
              <tbody>
                {invoices.map(inv => (
                  <tr key={inv.id}>
                    <td style={{ fontFamily:'monospace', fontSize:12 }}>{inv.invoice_number}</td>
                    <td><div style={{ fontWeight:500 }}>{inv.customer_name}</div><div style={{ fontSize:11, color:'#64748b' }}>{inv.customer_code}</div></td>
                    <td style={{ fontWeight:500 }}>৳{parseFloat(inv.total).toLocaleString()}</td>
                    <td style={{ color: new Date(inv.due_date)<new Date()&&inv.status==='pending'?'#ef4444':'#94a3b8', fontSize:12 }}>{new Date(inv.due_date).toLocaleDateString('en-BD')}</td>
                    <td><span className={`badge ${inv.status==='paid'?'badge-green':inv.status==='pending'?'badge-yellow':'badge-red'}`}>{inv.status}</span></td>
                  </tr>
                ))}
                {invoices.length===0 && <tr><td colSpan={5} style={{ textAlign:'center', color:'#64748b', padding:30 }}>No invoices</td></tr>}
              </tbody>
            </table>
          ) : (
            <table>
              <thead><tr><th>Customer</th><th>Amount</th><th>Method</th><th>Transaction ID</th><th>Date</th></tr></thead>
              <tbody>
                {payments.map(p => (
                  <tr key={p.id}>
                    <td><div style={{ fontWeight:500 }}>{p.customer_name}</div><div style={{ fontSize:11, color:'#64748b' }}>{p.customer_code}</div></td>
                    <td style={{ color:'#22c55e', fontWeight:500 }}>৳{parseFloat(p.amount).toLocaleString()}</td>
                    <td><span className="badge badge-blue">{p.method}</span></td>
                    <td style={{ fontFamily:'monospace', fontSize:12 }}>{p.transaction_id||'—'}</td>
                    <td style={{ color:'#64748b', fontSize:12 }}>{new Date(p.paid_at).toLocaleDateString('en-BD')}</td>
                  </tr>
                ))}
                {payments.length===0 && <tr><td colSpan={5} style={{ textAlign:'center', color:'#64748b', padding:30 }}>No payments</td></tr>}
              </tbody>
            </table>
          )}
        </div>
      )}
      <div className="pagination">
        <span className="page-info">{total} results</span>
        <button className="page-btn" disabled={page===1} onClick={() => setPage(p=>p-1)}>←</button>
        <button className="page-btn current">{page}</button>
        <button className="page-btn" onClick={() => setPage(p=>p+1)}>→</button>
      </div>
    </div>
  );
}
