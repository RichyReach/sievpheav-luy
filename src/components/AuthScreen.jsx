import React, { useState } from 'react';
import { Wallet, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  loginWithEmail,
  registerWithEmail,
  loginWithGoogle,
  sendResetPassword,
  translateFirebaseError
} from '../firebase/service';

export function AuthScreen() {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      if (mode === 'register') {
        if (password.length < 6) {
          throw { code: 'auth/weak-password' };
        }
        await registerWithEmail(displayName, email, password);
      } else {
        await loginWithEmail(email, password);
      }
    } catch (err) {
      setErrorMsg(translateFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setErrorMsg(translateFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim()) {
      setErrorMsg('សូមវាយអ៊ីមែលរបស់អ្នកជាមុនសិន រួចចុច «ភ្លេចពាក្យសម្ងាត់?»');
      return;
    }
    setLoading(true);
    try {
      await sendResetPassword(email);
      setInfoMsg('បានផ្ញើលីងកំណត់ពាក្យសម្ងាត់ថ្មីទៅកាន់អ៊ីមែលរបស់អ្នកហើយ (សូមពិនិត្យ Inbox ឬ Spam)');
    } catch (err) {
      setErrorMsg(translateFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen">
      <div className="login-card">
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: 10
          }}
        >
          <div className="brand-mark" style={{ width: 54, height: 54, borderRadius: 16 }}>
            <Wallet size={28} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>សៀវភៅលុយ</h1>
            <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-muted)' }}>
              កត់ចំណូលចំណាយប្រចាំថ្ងៃ និងភ្ជាប់បញ្ជីរួមគ្នាជាមួយដៃគូ
            </p>
          </div>
        </div>

        {/* Login / Register Switcher */}
        <div className="type-toggle">
          <button
            type="button"
            className="type-toggle-btn"
            style={
              mode === 'login'
                ? { background: 'var(--surface)', color: 'var(--text)', boxShadow: 'var(--shadow-sm)' }
                : {}
            }
            onClick={() => {
              setMode('login');
              setErrorMsg('');
              setInfoMsg('');
            }}
          >
            ចូលគណនី
          </button>
          <button
            type="button"
            className="type-toggle-btn"
            style={
              mode === 'register'
                ? { background: 'var(--surface)', color: 'var(--text)', boxShadow: 'var(--shadow-sm)' }
                : {}
            }
            onClick={() => {
              setMode('register');
              setErrorMsg('');
              setInfoMsg('');
            }}
          >
            ចុះឈ្មោះថ្មី
          </button>
        </div>

        {errorMsg && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 9,
              padding: '11px 13px',
              borderRadius: 12,
              background: 'var(--expense-soft)',
              color: 'var(--expense)',
              fontSize: 13,
              fontWeight: 500
            }}
          >
            <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 9,
              padding: '11px 13px',
              borderRadius: 12,
              background: 'var(--income-soft)',
              color: 'var(--income)',
              fontSize: 13,
              fontWeight: 500
            }}
          >
            <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{infoMsg}</span>
          </div>
        )}

        {/* Google Sign-In */}
        <button
          type="button"
          className="google-btn"
          onClick={handleGoogle}
          disabled={loading}
        >
          <svg width="18" height="18" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
            />
          </svg>
          {mode === 'register'
            ? 'ចុះឈ្មោះរហ័សដោយគណនី Google'
            : 'ចូលប្រើដោយគណនី Google'}
        </button>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            color: 'var(--text-muted)',
            fontSize: 12
          }}
        >
          <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          <span>ឬ ប្រើ Email និងពាក្យសម្ងាត់</span>
          <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {mode === 'register' && (
            <div className="field">
              <label>ឈ្មោះបង្ហាញក្នុងកម្មវិធី</label>
              <input
                type="text"
                className="input"
                placeholder="ឧ. គីមហ៊ុន ឬ ឈ្មោះភរិយា"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                disabled={loading}
                required
              />
            </div>
          )}

          <div className="field">
            <label>អ៊ីមែល (Email)</label>
            <input
              type="email"
              className="input"
              placeholder="name@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              required
            />
          </div>

          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label>ពាក្យសម្ងាត់</label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  style={{ fontSize: 12.5, color: 'var(--brand)', fontWeight: 600 }}
                  disabled={loading}
                >
                  ភ្លេចពាក្យសម្ងាត់?
                </button>
              )}
            </div>
            <input
              type="password"
              className="input"
              placeholder="យ៉ាងតិច ៦ តួអក្សរ"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ marginTop: 4, opacity: loading ? 0.7 : 1 }}
            disabled={loading}
          >
            {loading
              ? 'កំពុងដំណើរការ...'
              : mode === 'register'
                ? 'បង្កើតគណនីថ្មី'
                : 'ចូលប្រើកម្មវិធី'}
            {!loading && <ArrowRight size={16} />}
          </button>
        </form>
      </div>
    </div>
  );
}
