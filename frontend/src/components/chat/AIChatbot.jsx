import React, { useState, useRef, useEffect } from 'react';
import { chatAPI } from '../../utils/api';
import { X, Send, Mic, MicOff, Bot, RotateCcw, Globe } from 'lucide-react';
import toast from 'react-hot-toast';

const QUICK_ACTIONS = {
  en: [
    'Show overdue customers',
    'How many open tickets?',
    'Revenue this month',
    'Send due reminders',
  ],
  bn: [
    'বকেয়া গ্রাহক দেখান',
    'খোলা টিকিট কতটি?',
    'এই মাসের আয়',
    'রিমাইন্ডার পাঠান',
  ]
};

export default function AIChatbot({ onClose }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [lang, setLang] = useState('en');
  const [listening, setListening] = useState(false);
  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);

  // Greeting
  useEffect(() => {
    const greeting = lang === 'bn'
      ? 'হ্যালো! আমি MyNet ISP-এর AI সহকারী। গ্রাহক, বিল, টিকিট বা নেটওয়ার্ক সম্পর্কে কী জানতে চান?'
      : 'Hello! I\'m the MyNet ISP AI assistant. I can help you with customers, billing, tickets, SMS, and more. What do you need?';
    setMessages([{ role: 'assistant', content: greeting }]);
  }, [lang]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (text) => {
    const msg = text || input.trim();
    if (!msg || loading) return;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: msg }]);
    setLoading(true);
    try {
      const { data } = await chatAPI.sendMessage({
        message: msg,
        session_id: sessionId,
        language: lang,
      });
      setSessionId(data.session_id);
      setMessages(prev => [...prev, { role: 'assistant', content: data.message }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: lang === 'bn'
          ? 'দুঃখিত, এখন AI সেবা পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।'
          : 'Sorry, AI service is temporarily unavailable. Please try again.'
      }]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = async () => {
    if (sessionId) {
      try { await chatAPI.clearSession(sessionId); } catch (_) {}
    }
    setSessionId(null);
    const greeting = lang === 'bn'
      ? 'চ্যাট রিসেট হয়েছে। কী সাহায্য করতে পারি?'
      : 'Chat cleared. How can I help you?';
    setMessages([{ role: 'assistant', content: greeting }]);
  };

  const startVoice = () => {
    if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      toast.error('Voice not supported in this browser');
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SR();
    recognition.lang = lang === 'bn' ? 'bn-BD' : 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      setInput(transcript);
    };
    recognition.onerror = () => {
      setListening(false);
      toast.error('Voice recognition failed');
    };
    recognitionRef.current = recognition;
    recognition.start();
  };

  const stopVoice = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  return (
    <div style={styles.panel}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <div style={styles.botAvatar}><Bot size={16} /></div>
          <div>
            <div style={styles.botName}>ISP AI Assistant</div>
            <div style={styles.botStatus}>● Online · {lang === 'bn' ? 'বাংলা' : 'English'}</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            style={styles.iconBtn}
            onClick={() => setLang(l => l === 'en' ? 'bn' : 'en')}
            title="Switch language"
          >
            <Globe size={14} />
          </button>
          <button style={styles.iconBtn} onClick={clearChat} title="Clear chat">
            <RotateCcw size={14} />
          </button>
          <button style={styles.iconBtn} onClick={onClose} title="Close">
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div style={styles.messages}>
        {messages.map((msg, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start', marginBottom: 10 }}>
            {msg.role === 'assistant' && (
              <div style={styles.smallAvatar}><Bot size={12} /></div>
            )}
            <div style={msg.role === 'user' ? styles.userMsg : styles.botMsg}>
              {msg.content}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10 }}>
            <div style={styles.smallAvatar}><Bot size={12} /></div>
            <div style={styles.botMsg}>
              <span style={styles.typing}>
                <span>●</span><span>●</span><span>●</span>
              </span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick actions */}
      {messages.length <= 1 && (
        <div style={styles.quickActions}>
          {QUICK_ACTIONS[lang].map((action) => (
            <button key={action} style={styles.quickBtn} onClick={() => sendMessage(action)}>
              {action}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <div style={styles.inputRow}>
        <input
          style={styles.input}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
          placeholder={lang === 'bn' ? 'লিখুন বা বলুন...' : 'Type or speak...'}
          disabled={loading}
        />
        <button
          style={{ ...styles.iconBtn, color: listening ? '#ef4444' : '#64748b' }}
          onClick={listening ? stopVoice : startVoice}
          title={listening ? 'Stop listening' : 'Voice input'}
        >
          {listening ? <MicOff size={15} /> : <Mic size={15} />}
        </button>
        <button
          style={{ ...styles.sendBtn, opacity: (!input.trim() || loading) ? .5 : 1 }}
          onClick={() => sendMessage()}
          disabled={!input.trim() || loading}
        >
          <Send size={14} />
        </button>
      </div>

      <style>{`
        @keyframes typingBounce { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-6px)} }
        .typing span { display: inline-block; animation: typingBounce 1.2s infinite; }
        .typing span:nth-child(2) { animation-delay: .2s; }
        .typing span:nth-child(3) { animation-delay: .4s; }
      `}</style>
    </div>
  );
}

const styles = {
  panel: {
    position: 'fixed', bottom: 20, right: 20, width: 340, height: 500,
    background: '#1e293b', border: '1px solid #334155', borderRadius: 14,
    display: 'flex', flexDirection: 'column', zIndex: 500,
    boxShadow: '0 20px 60px rgba(0,0,0,.5)',
  },
  header: {
    padding: '12px 14px', borderBottom: '1px solid #334155',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    background: '#0f172a', borderRadius: '14px 14px 0 0',
  },
  headerLeft: { display: 'flex', alignItems: 'center', gap: 10 },
  botAvatar: {
    width: 32, height: 32, borderRadius: '50%', background: '#0284c7',
    display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff',
  },
  smallAvatar: {
    width: 24, height: 24, borderRadius: '50%', background: '#0284c7',
    display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff',
    flexShrink: 0, marginRight: 6, alignSelf: 'flex-start', marginTop: 2,
  },
  botName: { fontSize: 13, fontWeight: 600, color: '#f1f5f9' },
  botStatus: { fontSize: 10, color: '#22c55e' },
  iconBtn: {
    background: 'none', border: 'none', color: '#64748b', cursor: 'pointer',
    padding: '4px 6px', borderRadius: 5, display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  messages: { flex: 1, overflowY: 'auto', padding: '14px 12px', display: 'flex', flexDirection: 'column' },
  botMsg: {
    background: '#0f172a', color: '#cbd5e1', fontSize: 12.5, lineHeight: 1.55,
    padding: '8px 12px', borderRadius: '10px 10px 10px 3px', maxWidth: '85%',
  },
  userMsg: {
    background: '#0284c7', color: '#fff', fontSize: 12.5, lineHeight: 1.55,
    padding: '8px 12px', borderRadius: '10px 10px 3px 10px', maxWidth: '85%',
  },
  typing: { display: 'flex', gap: 4, padding: '2px 0' },
  quickActions: { padding: '0 12px 10px', display: 'flex', flexWrap: 'wrap', gap: 6 },
  quickBtn: {
    background: '#0f172a', border: '1px solid #334155', color: '#94a3b8',
    padding: '4px 10px', borderRadius: 20, fontSize: 11, cursor: 'pointer',
  },
  inputRow: {
    padding: '10px 12px', borderTop: '1px solid #334155',
    display: 'flex', gap: 8, alignItems: 'center', background: '#0f172a',
    borderRadius: '0 0 14px 14px',
  },
  input: {
    flex: 1, background: '#1e293b', border: '1px solid #334155', borderRadius: 7,
    padding: '7px 10px', fontSize: 13, color: '#e2e8f0', fontFamily: 'inherit',
    outline: 'none',
  },
  sendBtn: {
    background: '#0284c7', border: 'none', color: '#fff', borderRadius: 7,
    width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
    cursor: 'pointer', flexShrink: 0,
  },
};
