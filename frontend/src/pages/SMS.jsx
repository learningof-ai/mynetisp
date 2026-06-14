import React, { useState, useEffect } from 'react';
import { smsAPI } from '../utils/api';
import { Send, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';

export default function SMS() {
  const [tab, setTab] = useState('log');
  const [smsLog, setSmsLog] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [customForm, setCustomForm] = useState({ phones: '', message: '' });
  const [sending, setSending] = useState(false);
  const [bulkSending, setBulkSending] = useState(false);

  useEffect(() => { document.getElementById('page-title').textContent = 'SMS Automation'; }, []);

  useEffect(() => {
    Promise.all([smsAPI.log({ limit: 50 }), smsAPI.templates()])
      .then(([l, t]) => { setSmsLog(l.data.sms); setTemplates(t.data); })
      .finally(() => setLoading(false));
  }, []);

  const sendBulkDue = async () => {
    setBulkSending(true);
    try {
      const { data } = await smsAPI.sendBulkDue();
      toast.success(`Sent: ${data.sent}, Failed: ${data.failed}`);
      const logRes = await smsAPI.log({ limit: 50 });
      setSmsLog(logRes.data.sms);
    } catch (_) {} finally { setBulkSending(false); }
  };

  const sendCustom = async (e) => {
    e.preventDefault(); setSending(true);
    try {
      const phones = customForm.phones.split('\n').map(p => p.trim()).filter(Boolean);
      const { data } = await smsAPI.sendCustom({ phones, message: customForm.message });
      toast.success(`Sent to ${data.results.filter(r=>r.success).length} recipients`);
      setCustomForm({ phones:'', message:'' });
    } catch (_) {} finally { setSending(false); }
  };

  const STATUS_COLOR = { sent:'badge-green', failed:'badge-red', pending:'badge-yellow' };

  return (
    <div>
      <div className="page-header">
        <div className="page-heading">SMS Automation</div>
        <button className="btn btn-primary" onClick={sendBulkDue} disabled={bulkSending}>
          <Send size={15}/> {bulkSending?'Sending...':'Send Bulk Due Reminders'}
        </button>
      </div>

      <div style={{ display:'flex', gap:4, marginBottom:16 }}>
        {['log','templates','custom'].map(t=>(
          <button key={t} className={`btn ${tab===t?'btn-primary':'btn-secondary'}`} onClick={()=>setTab(t)} style={{ textTransform:'capitalize' }}>
            {t === 'log' ? 'SMS Log' : t === 'templates' ? 'Templates' : 'Custom Send'}
          </button>
        ))}
      </div>

      {tab === 'log' && (
        loading ? <div className="loading"><div className="spinner"/>Loading...</div> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Customer</th><th>Phone</th><th>Type</th><th>Message</th><th>Status</th><th>Sent At</th></tr></thead>
              <tbody>
                {smsLog.map(s=>(
                  <tr key={s.id}>
                    <td>{s.customer_name||'—'}</td>
                    <td style={{ fontFamily:'monospace', fontSize:12 }}>{s.phone}</td>
                    <td><span className="badge badge-gray">{s.type}</span></td>
                    <td style={{ maxWidth:280, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', fontSize:12, color:'#94a3b8' }}>{s.message}</td>
                    <td><span className={`badge ${STATUS_COLOR[s.status]||'badge-gray'}`}>{s.status}</span></td>
                    <td style={{ color:'#64748b', fontSize:12 }}>{s.sent_at?new Date(s.sent_at).toLocaleString('en-BD'):'—'}</td>
                  </tr>
                ))}
                {smsLog.length===0 && <tr><td colSpan={6} style={{ textAlign:'center', color:'#64748b', padding:30 }}>No SMS sent yet</td></tr>}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'templates' && (
        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          {templates.map(t=>(
            <div key={t.id} className="card">
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
                <div style={{ fontWeight:500, color:'#f1f5f9' }}>{t.name}</div>
                <span className="badge badge-blue">{t.type}</span>
              </div>
              <div style={{ marginBottom:8 }}>
                <div style={{ fontSize:11, color:'#64748b', marginBottom:4 }}>🇬🇧 English</div>
                <div style={{ fontSize:12, color:'#94a3b8', background:'#0f172a', padding:'8px 10px', borderRadius:6 }}>{t.message_en}</div>
              </div>
              <div>
                <div style={{ fontSize:11, color:'#64748b', marginBottom:4 }}>🇧🇩 Bangla</div>
                <div style={{ fontSize:12, color:'#94a3b8', background:'#0f172a', padding:'8px 10px', borderRadius:6 }}>{t.message_bn}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'custom' && (
        <div className="card" style={{ maxWidth:560 }}>
          <div className="card-title">Send Custom SMS</div>
          <form onSubmit={sendCustom}>
            <div className="form-group">
              <label className="form-label">Phone Numbers (one per line)</label>
              <textarea className="form-textarea" rows={5} value={customForm.phones} onChange={e=>setCustomForm(f=>({...f,phones:e.target.value}))} placeholder="017XXXXXXXX&#10;018XXXXXXXX&#10;019XXXXXXXX" required/>
              <div style={{ fontSize:11, color:'#64748b', marginTop:4 }}>Enter phone numbers, one per line. Max 160 chars per SMS.</div>
            </div>
            <div className="form-group">
              <label className="form-label">Message ({customForm.message.length}/160)</label>
              <textarea className="form-textarea" rows={4} maxLength={160} value={customForm.message} onChange={e=>setCustomForm(f=>({...f,message:e.target.value}))} required/>
            </div>
            <button type="submit" className="btn btn-primary" disabled={sending}><Send size={14}/> {sending?'Sending...':'Send SMS'}</button>
          </form>
        </div>
      )}
    </div>
  );
}
