import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ticketsAPI } from '../utils/api';
import { ArrowLeft, Bot, Send, CheckCircle, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';

export default function TicketDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => { load(); }, [id]);

  const load = async () => {
    try {
      const { data } = await ticketsAPI.get(id);
      setTicket(data);
      document.getElementById('page-title').textContent = data.ticket_number;
      if (data.ai_suggested_reply) setReply(data.ai_suggested_reply);
    } catch (_) {}
    setLoading(false);
  };

  const sendReply = async () => {
    if (!reply.trim()) return;
    setSending(true);
    try {
      await ticketsAPI.reply(id, { message: reply });
      toast.success('Reply sent');
      setReply('');
      load();
    } catch (_) {} finally { setSending(false); }
  };

  const closeTicket = async () => {
    await ticketsAPI.close(id);
    toast.success('Ticket resolved');
    load();
  };

  const getAISuggestion = async () => {
    setAiLoading(true);
    try {
      const { data } = await ticketsAPI.getAISuggestion(id);
      setReply(data.suggestion);
      toast.success('AI suggestion loaded');
    } catch (_) {} finally { setAiLoading(false); }
  };

  if (loading) return <div className="loading"><div className="spinner"/>Loading...</div>;
  if (!ticket) return <div className="empty">Ticket not found</div>;

  const P_COLOR = { critical:'#ef4444', high:'#f59e0b', medium:'#38bdf8', low:'#64748b' };

  return (
    <div>
      <div className="page-header">
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          <button className="btn btn-ghost" onClick={() => navigate('/tickets')}><ArrowLeft size={15}/></button>
          <div>
            <div className="page-heading">{ticket.ticket_number}</div>
            <div className="page-sub">{ticket.subject}</div>
          </div>
        </div>
        {ticket.status !== 'resolved' && (
          <button className="btn btn-success" onClick={closeTicket}><CheckCircle size={14}/> Mark Resolved</button>
        )}
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-title">Ticket Info</div>
          <table style={{ width:'100%', fontSize:13 }}>
            <tbody>
              {[
                ['Customer', ticket.customer_name||'—'],
                ['Phone', ticket.customer_phone||'—'],
                ['Category', ticket.category],
                ['Priority', <span style={{ color:P_COLOR[ticket.priority], fontWeight:500 }}>● {ticket.priority}</span>],
                ['Status', <span className={`badge ${ticket.status==='open'?'badge-blue':ticket.status==='resolved'?'badge-green':'badge-yellow'}`}>{ticket.status}</span>],
                ['AI Classified', ticket.ai_classified ? `Yes (${Math.round((ticket.ai_confidence||0)*100)}% confidence)` : 'No'],
                ['Opened', new Date(ticket.created_at).toLocaleString('en-BD')],
              ].map(([k,v])=>(
                <tr key={k}><td style={{ color:'#64748b', padding:'5px 0', width:120 }}>{k}</td><td style={{ color:'#e2e8f0', padding:'5px 0' }}>{v}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card">
          <div className="card-title">Original Issue</div>
          <div style={{ fontSize:13, color:'#cbd5e1', lineHeight:1.6 }}>{ticket.description}</div>
        </div>
      </div>

      {/* Conversation */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-title">Conversation</div>
        <div style={{ display:'flex', flexDirection:'column', gap:12, marginBottom:16 }}>
          {(ticket.replies||[]).map(r => (
            <div key={r.id} style={{
              padding:'10px 14px', borderRadius:8, fontSize:13, lineHeight:1.5,
              background: r.author_type==='ai' ? 'rgba(167,139,250,.08)' : r.author_type==='staff' ? '#0f172a' : '#0c1a35',
              border: `1px solid ${r.author_type==='ai'?'#3b1f5e':'#1e293b'}`,
            }}>
              <div style={{ fontSize:11, color:'#64748b', marginBottom:4, display:'flex', alignItems:'center', gap:6 }}>
                {r.author_type==='ai' && <Bot size={12} color="#a78bfa"/>}
                <span style={{ fontWeight:500 }}>{r.author_type==='ai'?'AI Assistant':r.author_name||'Staff'}</span>
                · {new Date(r.created_at).toLocaleString('en-BD')}
                {r.author_type==='ai' && <span style={{ background:'#3b1f5e', color:'#a78bfa', padding:'1px 6px', borderRadius:4, fontSize:10 }}>AI</span>}
              </div>
              {r.message}
            </div>
          ))}
          {!ticket.replies?.length && <div style={{ color:'#64748b', fontSize:13 }}>No replies yet.</div>}
        </div>

        {ticket.status !== 'resolved' && (
          <div>
            <div style={{ display:'flex', gap:8, marginBottom:8 }}>
              <button className="btn btn-secondary btn-sm" onClick={getAISuggestion} disabled={aiLoading}>
                <Sparkles size={13}/> {aiLoading ? 'Generating...' : 'AI Suggest Reply'}
              </button>
            </div>
            <textarea className="form-textarea" value={reply} onChange={e=>setReply(e.target.value)} rows={4} placeholder="Write your reply..."/>
            <div style={{ display:'flex', justifyContent:'flex-end', marginTop:8 }}>
              <button className="btn btn-primary" onClick={sendReply} disabled={!reply.trim()||sending}>
                <Send size={14}/> {sending?'Sending...':'Send Reply'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
