import React, { useState, useEffect } from 'react';
import { settingsAPI, packagesAPI } from '../utils/api';
import { Save } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Settings() {
  const [settings, setSettings] = useState({});
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newPkg, setNewPkg] = useState({ name:'', bandwidth_down:'', bandwidth_up:'', price:'', billing_cycle:'monthly' });

  useEffect(() => {
    document.getElementById('page-title').textContent = 'Settings';
    Promise.all([settingsAPI.get(), packagesAPI.list()])
      .then(([s,p]) => { setSettings(s.data); setPackages(p.data); })
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    try { await settingsAPI.update(settings); toast.success('Settings saved'); }
    catch (_) {} finally { setSaving(false); }
  };

  const addPackage = async (e) => {
    e.preventDefault();
    try { const { data } = await packagesAPI.create(newPkg); setPackages(p=>[...p,data]); setNewPkg({ name:'', bandwidth_down:'', bandwidth_up:'', price:'', billing_cycle:'monthly' }); toast.success('Package added'); }
    catch (_) {}
  };

  const set = (k,v) => setSettings(s=>({...s,[k]:v}));

  if (loading) return <div className="loading"><div className="spinner"/>Loading...</div>;

  return (
    <div>
      <div className="page-header">
        <div className="page-heading">Settings</div>
        <button className="btn btn-primary" onClick={save} disabled={saving}><Save size={14}/> {saving?'Saving...':'Save All'}</button>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-title">Company Info</div>
          {[['company_name','Company Name'],['company_phone','Support Phone'],['company_email','Support Email'],['company_address','Address']].map(([k,l])=>(
            <div key={k} className="form-group">
              <label className="form-label">{l}</label>
              <input className="form-input" value={settings[k]||''} onChange={e=>set(k,e.target.value)}/>
            </div>
          ))}
        </div>

        <div className="card">
          <div className="card-title">Automation Settings</div>
          {[
            ['auto_sms_due_reminder','Auto SMS Due Reminders','boolean'],
            ['due_reminder_days','Days Before Due for Reminder','number'],
            ['auto_suspend_overdue_days','Auto Suspend After X Days Overdue','number'],
            ['ai_auto_reply_tickets','AI Auto-Reply Low Priority Tickets','boolean'],
            ['vat_percent','VAT Percentage','number'],
          ].map(([k,l,t])=>(
            <div key={k} className="form-group">
              <label className="form-label">{l}</label>
              {t==='boolean'
                ? <select className="form-select" value={settings[k]||'false'} onChange={e=>set(k,e.target.value)}><option value="true">Enabled</option><option value="false">Disabled</option></select>
                : <input className="form-input" type="number" value={settings[k]||''} onChange={e=>set(k,e.target.value)}/>
              }
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-title">Packages / Plans</div>
        <div className="table-wrap" style={{ marginBottom:16 }}>
          <table>
            <thead><tr><th>Name</th><th>Speed</th><th>Price</th><th>Billing</th></tr></thead>
            <tbody>
              {packages.map(p=>(
                <tr key={p.id}>
                  <td style={{ fontWeight:500 }}>{p.name}</td>
                  <td>{p.bandwidth_down}/{p.bandwidth_up} {p.bandwidth_unit}</td>
                  <td style={{ color:'#22c55e' }}>৳{parseFloat(p.price).toLocaleString()}</td>
                  <td><span className="badge badge-blue">{p.billing_cycle}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ fontWeight:500, color:'#94a3b8', fontSize:13, marginBottom:10 }}>Add New Package</div>
        <form onSubmit={addPackage}>
          <div style={{ display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr auto', gap:10, alignItems:'flex-end' }}>
            <div><label className="form-label">Name</label><input className="form-input" value={newPkg.name} onChange={e=>setNewPkg(f=>({...f,name:e.target.value}))} placeholder="Premium 20Mbps" required/></div>
            <div><label className="form-label">Down Mbps</label><input className="form-input" type="number" value={newPkg.bandwidth_down} onChange={e=>setNewPkg(f=>({...f,bandwidth_down:e.target.value}))} required/></div>
            <div><label className="form-label">Up Mbps</label><input className="form-input" type="number" value={newPkg.bandwidth_up} onChange={e=>setNewPkg(f=>({...f,bandwidth_up:e.target.value}))}/></div>
            <div><label className="form-label">Price (৳)</label><input className="form-input" type="number" value={newPkg.price} onChange={e=>setNewPkg(f=>({...f,price:e.target.value}))} required/></div>
            <div><label className="form-label">Cycle</label><select className="form-select" value={newPkg.billing_cycle} onChange={e=>setNewPkg(f=>({...f,billing_cycle:e.target.value}))}><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></div>
            <button type="submit" className="btn btn-primary">Add</button>
          </div>
        </form>
      </div>
    </div>
  );
}
