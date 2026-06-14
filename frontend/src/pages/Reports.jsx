import React, { useState, useEffect } from 'react';
import { reportsAPI } from '../utils/api';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';

export default function Reports() {
  const [type, setType] = useState('revenue');
  const [from, setFrom] = useState(new Date(new Date().setMonth(new Date().getMonth()-1)).toISOString().split('T')[0]);
  const [to, setTo] = useState(new Date().toISOString().split('T')[0]);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => { document.getElementById('page-title').textContent = 'Reports'; }, []);

  const load = async () => {
    setLoading(true);
    try {
      const { data: d } = await reportsAPI.get({ type, from, to });
      setData(d.data);
    } catch (_) {}
    setLoading(false);
  };

  useEffect(() => { load(); }, [type]);

  return (
    <div>
      <div className="page-header"><div className="page-heading">Reports</div></div>
      <div className="filters" style={{ marginBottom: 20 }}>
        {['revenue','customers','tickets','sms'].map(t=>(
          <button key={t} className={`btn ${type===t?'btn-primary':'btn-secondary'}`} onClick={()=>setType(t)} style={{ textTransform:'capitalize' }}>{t}</button>
        ))}
        <input type="date" className="filter-input" value={from} onChange={e=>setFrom(e.target.value)}/>
        <input type="date" className="filter-input" value={to} onChange={e=>setTo(e.target.value)}/>
        <button className="btn btn-secondary" onClick={load}>Apply</button>
      </div>

      {loading ? <div className="loading"><div className="spinner"/>Loading...</div> : (
        <div className="card">
          <div className="card-title" style={{ textTransform:'capitalize' }}>{type} Report ({from} → {to})</div>
          <ResponsiveContainer width="100%" height={340}>
            {type === 'revenue' ? (
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b"/>
                <XAxis dataKey="date" tick={{ fontSize:11, fill:'#64748b' }}/>
                <YAxis tick={{ fontSize:11, fill:'#64748b' }} tickFormatter={v=>`৳${(v/1000).toFixed(0)}k`}/>
                <Tooltip contentStyle={{ background:'#1e293b', border:'1px solid #334155', borderRadius:8, fontSize:12 }} formatter={v=>[`৳${parseFloat(v).toLocaleString()}`,'Revenue']}/>
                <Bar dataKey="total" fill="#38bdf8" radius={[3,3,0,0]}/>
              </BarChart>
            ) : (
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b"/>
                <XAxis dataKey={data[0] ? Object.keys(data[0])[0] : 'date'} tick={{ fontSize:11, fill:'#64748b' }}/>
                <YAxis tick={{ fontSize:11, fill:'#64748b' }}/>
                <Tooltip contentStyle={{ background:'#1e293b', border:'1px solid #334155', borderRadius:8, fontSize:12 }}/>
                <Bar dataKey="count" fill="#22c55e" radius={[3,3,0,0]}/>
              </BarChart>
            )}
          </ResponsiveContainer>
          <div className="table-wrap" style={{ marginTop:16 }}>
            <table>
              <thead><tr>{data[0] && Object.keys(data[0]).map(k=><th key={k}>{k}</th>)}</tr></thead>
              <tbody>
                {data.slice(0,20).map((row,i)=>(
                  <tr key={i}>{Object.values(row).map((v,j)=><td key={j}>{typeof v==='number'&&type==='revenue'?`৳${parseFloat(v).toLocaleString()}`:v}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
