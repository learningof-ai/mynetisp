import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ticketsAPI } from '../utils/api';
import { PlusCircle, Eye, Bot } from 'lucide-react';
import toast from 'react-hot-toast';

const P_COLOR = { critical:'#ef4444', high:'#f59e0b', medium:'#38bdf8', low:'#64748b' };

export default function Tickets() {
  const [tickets, setTickets] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [stats, setStats] = useState({});
  const navigate = useNavigate();

  useEffect(() => { document.getElementById('page-title').textContent = 'Tickets'; }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, sRes] = await Promise.all([
        ticketsAPI.list({ status, priority, page, limit: 20 }),
        ticketsAPI.stats()
      ]);
      setTickets(tRes.data.tickets); setTotal(tRes.data.total); setStats(sRes.data);
    } catch (_) {}
    setLoading(false);
  }, [status, priority, page]);

  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-heading">Support Tickets</div>
          <div className="page-sub">{stats.open} open · {stats.ai_handled_month} AI handled this month</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}><PlusCircle size={15}/> New Ticket</button>
      </div>

      <div className="stats-grid" style={{ marginBottom: 20 }}>
        {[['Open', stats.open,'badge-blue'],['Critical', stats.critical,'badge-red'],['AI Handled', stats.ai_handled_month,'badge-purple'],['Resolved', stats.resolved,'badge-green']].map(([l,v,b]) => (
          <div key={l} className="stat-card"><div className="stat-label">{l}</div><div className="stat-value">{v||0}</div></div>
        ))}
      </div>

      <div className="filters">
        <select className="filter-input" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All Status</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
        </select>
        <select className="filter-input" value={priority} onChange={e => { setPriority(e.target.value); setPage(1); }}>
          <option value="">All Priority</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {loading ? <div className="loading"><div className="spinner"/>Loading...</div> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Ticket</th><th>Customer</th><th>Subject</th><th>Category</th><th>Priority</th><th>AI</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {tickets.map(t => (
                <tr key={t.id}>
                  <td style={{ fontFamily:'monospace', fontSize:12 }}>{t.ticket_number}</td>
                  <td>{t.customer_name||'—'}</td>
                  <td style={{ maxWidth:200, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{t.subject}</td>
                  <td><span className="badge badge-gray">{t.category}</span></td>
                  <td><span style={{ color:P_COLOR[t.priority], fontWeight:500, fontSize:12 }}>● {t.priority}</span></td>
                  <td>{t.ai_classified ? <span title="AI classified"><Bot size={14} color="#a78bfa"/></span> : '—'}</td>
                  <td><span className={`badge ${t.status==='open'?'badge-blue':t.status==='resolved'?'badge-green':'badge-yellow'}`}>{t.status}</span></td>
                  <td><button className="btn btn-ghost btn-sm" onClick={() => navigate(`/tickets/${t.id}`)}><Eye size={13}/></button></td>
                </tr>
              ))}
              {tickets.length===0 && <tr><td colSpan={8} style={{ textAlign:'center', color:'#64748b', padding:30 }}>No tickets</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {showModal && <CreateTicketModal onClose={() => setShowModal(false)} onSuccess={() => { setShowModal(false); load(); }}/>}
    </div>
  );
}

function CreateTicketModal({ onClose, onSuccess }) {
  const [form, setForm] = useState({ subject:'', description:'', category:'general', priority:'medium' });
  const [saving, setSaving] = useState(false);
  const set = (k,v) => setForm(f => ({...f,[k]:v}));
  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await ticketsAPI.create(form); toast.success('Ticket created'); onSuccess(); }
    catch (_) {} finally { setSaving(false); }
  };
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header"><div className="modal-title">New Ticket</div><button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button></div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group"><label className="form-label">Subject *</label><input className="form-input" value={form.subject} onChange={e=>set('subject',e.target.value)} required/></div>
            <div className="grid-2">
              <div className="form-group"><label className="form-label">Category</label>
                <select className="form-select" value={form.category} onChange={e=>set('category',e.target.value)}>
                  {['billing','technical','connection','complaint','general'].map(c=><option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="form-group"><label className="form-label">Priority</label>
                <select className="form-select" value={form.priority} onChange={e=>set('priority',e.target.value)}>
                  {['low','medium','high','critical'].map(p=><option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
            <div className="form-group"><label className="form-label">Description *</label><textarea className="form-textarea" value={form.description} onChange={e=>set('description',e.target.value)} rows={4} required/></div>
            <div style={{ background:'#0f172a', padding:'10px 12px', borderRadius:8, fontSize:12, color:'#64748b' }}>
              🤖 AI will automatically classify priority and suggest a reply
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving?'Creating...':'Create Ticket'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
