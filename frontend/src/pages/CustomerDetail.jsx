import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { customersAPI, paymentsAPI, packagesAPI, zonesAPI } from '../utils/api';
import { ArrowLeft, Ban, CheckCircle, Receipt, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';

export default function CustomerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showPayment, setShowPayment] = useState(false);
  const [payForm, setPayForm] = useState({ amount: '', method: 'cash', invoice_id: '', notes: '' });
  const [paying, setPaying] = useState(false);

  useEffect(() => { load(); }, [id]);

  const load = async () => {
    try {
      const { data } = await customersAPI.get(id);
      setCustomer(data);
      document.getElementById('page-title').textContent = data.name;
    } catch (_) {}
    setLoading(false);
  };

  const recordPayment = async (e) => {
    e.preventDefault();
    setPaying(true);
    try {
      await paymentsAPI.record({ ...payForm, customer_id: id });
      toast.success('Payment recorded');
      setShowPayment(false);
      setPayForm({ amount: '', method: 'cash', invoice_id: '', notes: '' });
      load();
    } catch (_) {} finally { setPaying(false); }
  };

  if (loading) return <div className="loading"><div className="spinner" />Loading...</div>;
  if (!customer) return <div className="empty">Customer not found</div>;

  const statusColor = { active: '#22c55e', suspended: '#ef4444', expired: '#f59e0b' };

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-ghost" onClick={() => navigate('/customers')}><ArrowLeft size={15} /></button>
          <div>
            <div className="page-heading">{customer.name}</div>
            <div className="page-sub">{customer.customer_code} · {customer.zone_name}</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary" onClick={() => setShowPayment(true)}><Receipt size={14} /> Record Payment</button>
          {customer.status === 'active'
            ? <button className="btn btn-danger" onClick={async () => { await customersAPI.suspend(id,{}); toast.success('Suspended'); load(); }}><Ban size={14} /> Suspend</button>
            : <button className="btn btn-success" onClick={async () => { await customersAPI.activate(id); toast.success('Activated'); load(); }}><CheckCircle size={14} /> Activate</button>
          }
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-title">Customer Info</div>
          <table style={{ width: '100%', fontSize: 13 }}>
            <tbody>
              {[
                ['Status', <span style={{ color: statusColor[customer.status] || '#94a3b8', fontWeight: 500 }}>{customer.status?.toUpperCase()}</span>],
                ['Phone', customer.phone], ['Alt Phone', customer.phone_alt || '—'], ['Email', customer.email || '—'],
                ['Address', customer.address || '—'], ['NID', customer.nid || '—'],
                ['Username', customer.username || '—'], ['IP Address', customer.ip_address || '—'],
                ['Joined', customer.joined_at ? new Date(customer.joined_at).toLocaleDateString('en-BD') : '—'],
                ['Expires', customer.expires_at ? new Date(customer.expires_at).toLocaleDateString('en-BD') : '—'],
              ].map(([k, v]) => (
                <tr key={k}>
                  <td style={{ color: '#64748b', padding: '5px 0', width: 110 }}>{k}</td>
                  <td style={{ color: '#e2e8f0', padding: '5px 0' }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="card-title">Package & Billing</div>
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 18, fontWeight: 600, color: '#f1f5f9' }}>{customer.package_name}</div>
            <div style={{ fontSize: 13, color: '#64748b' }}>{customer.bandwidth_down}/{customer.bandwidth_up} {customer.bandwidth_unit}</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#22c55e', marginTop: 8 }}>৳{parseFloat(customer.package_price || 0).toLocaleString()}/mo</div>
          </div>
          <div style={{ padding: '12px', background: '#0f172a', borderRadius: 8, marginBottom: 10 }}>
            <div style={{ fontSize: 11, color: '#64748b' }}>Account Balance</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: parseFloat(customer.balance) < 0 ? '#ef4444' : '#22c55e' }}>
              ৳{parseFloat(customer.balance || 0).toLocaleString()}
            </div>
          </div>
          <div style={{ fontSize: 12, color: '#64748b', display: 'flex', gap: 16 }}>
            <span>SMS: {customer.sms_enabled ? '✅' : '❌'}</span>
            <span>Auto Renew: {customer.auto_renew ? '✅' : '❌'}</span>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-title">Recent Invoices</div>
          <table style={{ width: '100%', fontSize: 12 }}>
            <thead><tr><th>Invoice</th><th>Amount</th><th>Due</th><th>Status</th></tr></thead>
            <tbody>
              {(customer.invoices || []).map(inv => (
                <tr key={inv.id}>
                  <td style={{ fontFamily: 'monospace' }}>{inv.invoice_number}</td>
                  <td>৳{parseFloat(inv.total).toLocaleString()}</td>
                  <td style={{ color: new Date(inv.due_date) < new Date() && inv.status === 'pending' ? '#ef4444' : '#94a3b8' }}>
                    {new Date(inv.due_date).toLocaleDateString('en-BD')}
                  </td>
                  <td><span className={`badge ${inv.status === 'paid' ? 'badge-green' : inv.status === 'pending' ? 'badge-yellow' : 'badge-gray'}`}>{inv.status}</span></td>
                </tr>
              ))}
              {!customer.invoices?.length && <tr><td colSpan={4} style={{ color: '#64748b', textAlign: 'center' }}>No invoices</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="card-title">Recent Payments</div>
          <table style={{ width: '100%', fontSize: 12 }}>
            <thead><tr><th>Amount</th><th>Method</th><th>Date</th></tr></thead>
            <tbody>
              {(customer.payments || []).map(p => (
                <tr key={p.id}>
                  <td style={{ color: '#22c55e', fontWeight: 500 }}>৳{parseFloat(p.amount).toLocaleString()}</td>
                  <td><span className="badge badge-blue">{p.method}</span></td>
                  <td style={{ color: '#64748b' }}>{new Date(p.paid_at).toLocaleDateString('en-BD')}</td>
                </tr>
              ))}
              {!customer.payments?.length && <tr><td colSpan={3} style={{ color: '#64748b', textAlign: 'center' }}>No payments</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {showPayment && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowPayment(false)}>
          <div className="modal">
            <div className="modal-header">
              <div className="modal-title">Record Payment — {customer.name}</div>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowPayment(false)}>✕</button>
            </div>
            <form onSubmit={recordPayment}>
              <div className="modal-body">
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Amount (৳) *</label>
                    <input className="form-input" type="number" value={payForm.amount} onChange={e => setPayForm(f => ({...f, amount: e.target.value}))} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Method *</label>
                    <select className="form-select" value={payForm.method} onChange={e => setPayForm(f => ({...f, method: e.target.value}))}>
                      <option value="cash">Cash</option>
                      <option value="bkash">bKash</option>
                      <option value="nagad">Nagad</option>
                      <option value="bank">Bank Transfer</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Invoice</label>
                  <select className="form-select" value={payForm.invoice_id} onChange={e => setPayForm(f => ({...f, invoice_id: e.target.value}))}>
                    <option value="">— Select invoice (optional) —</option>
                    {(customer.invoices || []).filter(i => i.status === 'pending').map(inv => (
                      <option key={inv.id} value={inv.id}>{inv.invoice_number} — ৳{inv.total}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Transaction ID / Notes</label>
                  <input className="form-input" value={payForm.notes} onChange={e => setPayForm(f => ({...f, notes: e.target.value}))} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowPayment(false)}>Cancel</button>
                <button type="submit" className="btn btn-success" disabled={paying}>{paying ? 'Recording...' : 'Record Payment'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
