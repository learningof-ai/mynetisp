import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { Wifi, Eye, EyeOff } from 'lucide-react';

export default function Login() {
  const { login, loading } = useAuth();
  const [email, setEmail] = useState('admin@mynetisp.com');
  const [password, setPassword] = useState('Admin@1234');
  const [showPass, setShowPass] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await login(email, password);
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.logo}>
          <div style={styles.logoIcon}><Wifi size={24} color="#38bdf8" /></div>
          <div style={styles.logoText}>MyNet ISP</div>
          <div style={styles.logoSub}>Admin Panel v2.0</div>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={styles.group}>
            <label style={styles.label}>Email</label>
            <input
              style={styles.input}
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>
          <div style={styles.group}>
            <label style={styles.label}>Password</label>
            <div style={{ position: 'relative' }}>
              <input
                style={styles.input}
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                style={styles.eyeBtn}
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <button style={styles.btn} type="submit" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={styles.hint}>
          Default: admin@mynetisp.com / Admin@1234
        </div>
      </div>

      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #0f172a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
      `}</style>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh', background: '#0f172a',
    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20
  },
  card: {
    background: '#1e293b', border: '1px solid #334155', borderRadius: 14,
    padding: '36px 32px', width: '100%', maxWidth: 380
  },
  logo: { textAlign: 'center', marginBottom: 28 },
  logoIcon: {
    width: 52, height: 52, background: '#0f172a', borderRadius: 14,
    display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px'
  },
  logoText: { fontSize: 20, fontWeight: 700, color: '#f1f5f9' },
  logoSub: { fontSize: 12, color: '#64748b', marginTop: 3 },
  group: { marginBottom: 16 },
  label: { fontSize: 12, fontWeight: 500, color: '#94a3b8', display: 'block', marginBottom: 6 },
  input: {
    width: '100%', background: '#0f172a', border: '1px solid #334155',
    borderRadius: 8, padding: '10px 14px', fontSize: 14, color: '#e2e8f0',
    fontFamily: 'inherit', outline: 'none'
  },
  eyeBtn: {
    position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
    background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', display: 'flex'
  },
  btn: {
    width: '100%', background: '#0284c7', color: '#fff', border: 'none',
    borderRadius: 8, padding: '10px', fontSize: 14, fontWeight: 600,
    cursor: 'pointer', marginTop: 6, transition: 'background .15s'
  },
  hint: { fontSize: 11, color: '#475569', textAlign: 'center', marginTop: 20 }
};
