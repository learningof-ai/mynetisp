import React, { useState, useEffect } from 'react';
import { authAPI } from '../utils/api';
import { UserPlus, ToggleLeft, ToggleRight } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Users() {
  const [users, setUsers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name:'', email:'', phone:'', password:'', role:'collector' });
  const [saving, setSaving] = useState(false);

  useEffect(() => { document.getElementById('page-title').textContent = 'Users'; load(); }, []);

  const load = async () => {
    try { const { data } = await authAPI.listUsers(); setUsers(data); } catch (_) {}
  };

  const toggle = async (id) => {
    try { await authAPI.toggleUser(id); toast.success('User updated'); load(); } catch (_) {}
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await authAPI.createUser(form); toast.success('User created'); setShowModal(false); setForm({ name:'', email:'', phone:'', password:'', role:'collector' }); load(); }
    catch (_) {} finally { setSaving(false); }
  };

  const ROLE_BADGE = { admin:'badge-red', manager:'badge-blue', collector:'badge-green', support:'badge-yellow' };

  return (
    <div>
      <div className="page-header">
        <div className="page-heading">Staff Users</div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}><UserPlus size={15}/> Add User</button>
      </div>

      <div className="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Last Login</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {users.map(u=>(
              <tr key={u.id}>
                <td style={{ fontWeight:500 }}>{u.name}</td>
                <td style={{ color:'#64748b' }}>{u.email}</td>
                <td>{u.phone||'—'}</td>
                <td><span className={`badge ${ROLE_BADGE[u.role]||'badge-gray'}`}>{u.role}</span></td>
                <td style={{ color:'#64748b', fontSize:12 }}>{u.last_login?new Date(u.last_login).toLocaleDateString('en-BD'):'Never'}</td>
                <td><span className={`badge ${u.is_active?'badge-green':'badge-red'}`}>{u.is_active?'Active':'Inactive'}</span></td>
                <td>
                  <button className="btn btn-ghost btn-sm" onClick={()=>toggle(u.id)} title={u.is_active?'Deactivate':'Activate'}>
                    {u.is_active?<ToggleRight size={16} color="#22c55e"/>:<ToggleLeft size={16} color="#64748b"/>}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&setShowModal(false)}>
          <div className="modal">
            <div className="modal-header"><div className="modal-title">Add Staff User</div><button className="btn btn-ghost btn-sm" onClick={()=>setShowModal(false)}>✕</button></div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="grid-2">
                  <div className="form-group"><label className="form-label">Full Name *</label><input className="form-input" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} required/></div>
                  <div className="form-group"><label className="form-label">Phone</label><input className="form-input" value={form.phone} onChange={e=>setForm(f=>({...f,phone:e.target.value}))}/></div>
                </div>
                <div className="form-group"><label className="form-label">Email *</label><input className="form-input" type="email" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} required/></div>
                <div className="grid-2">
                  <div className="form-group"><label className="form-label">Password *</label><input className="form-input" type="password" value={form.password} onChange={e=>setForm(f=>({...f,password:e.target.value}))} minLength={8} required/></div>
                  <div className="form-group"><label className="form-label">Role</label>
                    <select className="form-select" value={form.role} onChange={e=>setForm(f=>({...f,role:e.target.value}))}>
                      <option value="admin">Admin</option>
                      <option value="manager">Manager</option>
                      <option value="collector">Collector</option>
                      <option value="support">Support</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={()=>setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving?'Creating...':'Create User'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
