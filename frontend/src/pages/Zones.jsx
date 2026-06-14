import React, { useState, useEffect } from 'react';
import { zonesAPI } from '../utils/api';
import { PlusCircle, Wifi } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Zones() {
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name:'', description:'', nas_ip:'', nas_port:'1812', nas_secret:'', mikrotik_ip:'', mikrotik_user:'admin', mikrotik_pass:'' });
  const [saving, setSaving] = useState(false);

  useEffect(() => { document.getElementById('page-title').textContent = 'Zones / NAS'; load(); }, []);

  const load = async () => {
    try { const { data } = await zonesAPI.list(); setZones(data); } catch (_) {}
    setLoading(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await zonesAPI.create(form); toast.success('Zone created'); setShowModal(false); load(); }
    catch (_) {} finally { setSaving(false); }
  };

  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  return (
    <div>
      <div className="page-header">
        <div className="page-heading">Zones / NAS Management</div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}><PlusCircle size={15}/> Add Zone</button>
      </div>

      {loading ? <div className="loading"><div className="spinner"/>Loading...</div> : (
        <div className="stats-grid">
          {zones.map(z=>(
            <div key={z.id} className="card">
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:12 }}>
                <div style={{ width:36, height:36, background:'#0f172a', borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <Wifi size={18} color="#38bdf8"/>
                </div>
                <div>
                  <div style={{ fontWeight:500, color:'#f1f5f9' }}>{z.name}</div>
                  <div style={{ fontSize:11, color:'#64748b' }}>{z.description}</div>
                </div>
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, fontSize:12 }}>
                {[
                  ['NAS IP', z.nas_ip||'—'],
                  ['Mikrotik', z.mikrotik_ip||'—'],
                  ['Active', z.active_customers||0],
                  ['Total', z.total_customers||0],
                ].map(([k,v])=>(
                  <div key={k} style={{ background:'#0f172a', padding:'6px 10px', borderRadius:6 }}>
                    <div style={{ color:'#64748b', fontSize:10 }}>{k}</div>
                    <div style={{ color:'#e2e8f0', fontWeight:500 }}>{v}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&setShowModal(false)}>
          <div className="modal">
            <div className="modal-header"><div className="modal-title">Add Zone</div><button className="btn btn-ghost btn-sm" onClick={()=>setShowModal(false)}>✕</button></div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="grid-2">
                  <div className="form-group"><label className="form-label">Zone Name *</label><input className="form-input" value={form.name} onChange={e=>set('name',e.target.value)} required/></div>
                  <div className="form-group"><label className="form-label">Description</label><input className="form-input" value={form.description} onChange={e=>set('description',e.target.value)}/></div>
                </div>
                <div className="grid-2">
                  <div className="form-group"><label className="form-label">NAS IP</label><input className="form-input" value={form.nas_ip} onChange={e=>set('nas_ip',e.target.value)} placeholder="192.168.1.1"/></div>
                  <div className="form-group"><label className="form-label">NAS Secret</label><input className="form-input" value={form.nas_secret} onChange={e=>set('nas_secret',e.target.value)}/></div>
                </div>
                <div className="grid-2">
                  <div className="form-group"><label className="form-label">Mikrotik IP</label><input className="form-input" value={form.mikrotik_ip} onChange={e=>set('mikrotik_ip',e.target.value)}/></div>
                  <div className="form-group"><label className="form-label">Mikrotik Pass</label><input className="form-input" type="password" value={form.mikrotik_pass} onChange={e=>set('mikrotik_pass',e.target.value)}/></div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={()=>setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving?'Creating...':'Create Zone'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
