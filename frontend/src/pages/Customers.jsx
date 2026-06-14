import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { customersAPI, zonesAPI, packagesAPI } from '../utils/api';
import { UserPlus, Search, Filter, Eye, Ban, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_BADGE = { active: 'badge-green', suspended: 'badge-red', expired: 'badge-yellow', inactive: 'badge-gray', terminated: 'badge-gray' };

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [zones, setZones] = useState([]);
  const [packages, setPackages] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const navigate = useNavigate();

  useEffect(() => { document.getElementById('page-title').textContent = 'Customers'; }, []);

  useEffect(() => {
    zonesAPI.list().then(r => setZones(r.data));
    packagesAPI.list().then(r => setPackages(r.data));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await customersAPI.list({ search, status, zone_id: zoneId, page, limit: 20 });
      setCustomers(data.customers);
      setTotal(data.total);
      setPages(data.pages);
    } catch (_) {}
    setLoading(false);
  }, [search, status, zoneId, page]);

  useEffect(() => { load(); }, [load]);

  const handleSuspend = async (id, name) => {
    if (!window.confirm(`Suspend ${name}?`)) return;
    try {
      await customersAPI.suspend(id, { reason: 'Manual suspension' });
      toast.success('Customer suspended');
      load();
    } catch (_) {}
  };

  const handleActivate = async (id) => {
    try {
      await customersAPI.activate(id);
      toast.success('Customer activated');
      load();
    } catch (_) {}
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-heading">Customers</div>
          <div className="page-sub">{total.toLocaleString()} total customers</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <UserPlus size={15} /> Add Customer
        </button>
      </div>

      <div className="filters">
        <div style={{ position: 'relative', flex: 1, maxWidth: 300 }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
          <input className="filter-input" style={{ paddingLeft: 32, width: '100%' }} placeholder="Search name, phone, code..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <select className="filter-input" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="expired">Expired</option>
        </select>
        <select className="filter-input" value={zoneId} onChange={e => { setZoneId(e.target.value); setPage(1); }}>
          <option value="">All Zones</option>
          {zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
        </select>
      </div>

      {loading ? <div className="loading"><div className="spinner" />Loading...</div> : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Zone</th>
                  <th>Package</th>
                  <th>Balance</th>
                  <th>Expires</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map(c => (
                  <tr key={c.id}>
                    <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{c.customer_code}</td>
                    <td style={{ fontWeight: 500 }}>{c.name}</td>
                    <td>{c.phone}</td>
                    <td>{c.zone_name || '—'}</td>
                    <td>{c.package_name ? `${c.package_name}` : '—'}</td>
                    <td style={{ color: parseFloat(c.balance) < 0 ? '#ef4444' : '#22c55e' }}>
                      ৳{parseFloat(c.balance || 0).toLocaleString()}
                    </td>
                    <td style={{ color: new Date(c.expires_at) < new Date() ? '#ef4444' : '#94a3b8', fontSize: 12 }}>
                      {c.expires_at ? new Date(c.expires_at).toLocaleDateString('en-BD') : '—'}
                    </td>
                    <td><span className={`badge ${STATUS_BADGE[c.status] || 'badge-gray'}`}>{c.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/customers/${c.id}`)} title="View"><Eye size={13} /></button>
                        {c.status === 'active'
                          ? <button className="btn btn-ghost btn-sm" onClick={() => handleSuspend(c.id, c.name)} title="Suspend" style={{ color: '#ef4444' }}><Ban size={13} /></button>
                          : <button className="btn btn-ghost btn-sm" onClick={() => handleActivate(c.id)} title="Activate" style={{ color: '#22c55e' }}><CheckCircle size={13} /></button>
                        }
                      </div>
                    </td>
                  </tr>
                ))}
                {customers.length === 0 && (
                  <tr><td colSpan={9} style={{ textAlign: 'center', color: '#64748b', padding: 30 }}>No customers found</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="pagination">
            <span className="page-info">{total} results</span>
            <button className="page-btn" disabled={page === 1} onClick={() => setPage(p => p - 1)}>←</button>
            {Array.from({ length: Math.min(5, pages) }, (_, i) => {
              const p = Math.max(1, Math.min(page - 2, pages - 4)) + i;
              return <button key={p} className={`page-btn ${p === page ? 'current' : ''}`} onClick={() => setPage(p)}>{p}</button>;
            })}
            <button className="page-btn" disabled={page === pages} onClick={() => setPage(p => p + 1)}>→</button>
          </div>
        </>
      )}

      {showModal && (
        <AddCustomerModal
          zones={zones}
          packages={packages}
          onClose={() => setShowModal(false)}
          onSuccess={() => { setShowModal(false); load(); }}
        />
      )}
    </div>
  );
}

function AddCustomerModal({ zones, packages, onClose, onSuccess }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', zone_id: '', package_id: '', username: '', auto_renew: true, sms_enabled: true });
  const [saving, setSaving] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await customersAPI.create(form);
      toast.success('Customer created');
      onSuccess();
    } catch (_) {} finally { setSaving(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <div className="modal-title">Add New Customer</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input className="form-input" value={form.name} onChange={e => set('name', e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">Phone *</label>
                <input className="form-input" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="017XXXXXXXX" required />
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Zone *</label>
                <select className="form-select" value={form.zone_id} onChange={e => set('zone_id', e.target.value)} required>
                  <option value="">Select zone</option>
                  {zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Package *</label>
                <select className="form-select" value={form.package_id} onChange={e => set('package_id', e.target.value)} required>
                  <option value="">Select package</option>
                  {packages.map(p => <option key={p.id} value={p.id}>{p.name} — ৳{p.price}/mo</option>)}
                </select>
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="form-input" type="email" value={form.email} onChange={e => set('email', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Username (PPPoE)</label>
                <input className="form-input" value={form.username} onChange={e => set('username', e.target.value)} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Address</label>
              <textarea className="form-textarea" value={form.address} onChange={e => set('address', e.target.value)} rows={2} />
            </div>
            <div style={{ display: 'flex', gap: 20 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#94a3b8', cursor: 'pointer' }}>
                <input type="checkbox" checked={form.auto_renew} onChange={e => set('auto_renew', e.target.checked)} />
                Auto Renew
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#94a3b8', cursor: 'pointer' }}>
                <input type="checkbox" checked={form.sms_enabled} onChange={e => set('sms_enabled', e.target.checked)} />
                Enable SMS
              </label>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Creating...' : 'Create Customer'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
