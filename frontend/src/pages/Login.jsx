import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, User, Mail, Lock, Shield } from 'lucide-react';

const API = 'http://localhost:5000';

export default function Login() {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({ name: '', email: '', password: '', role: 'Parent' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    const endpoint = isLogin ? '/auth/login' : '/auth/register';
    const body = isLogin ? { email: formData.email, password: formData.password } : formData;

    try {
      const res = await fetch(`${API}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();

      if (res.ok) {
        if (isLogin) {
          localStorage.setItem('token', data.token);
          localStorage.setItem('role', data.role);
          localStorage.setItem('name', data.name);
          localStorage.setItem('userId', data.id);
          navigate('/dashboard');
          window.location.reload();
        } else {
          setSuccess('Account created! You can now log in.');
          setIsLogin(true);
          setFormData({ ...formData, name: '' });
        }
      } else {
        setError(data.message || 'Something went wrong.');
      }
    } catch (err) {
      setError('Unable to connect to the server. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="glass-panel auth-card">

        {/* Brand */}
        <div className="auth-brand">
          <div className="icon-wrapper">
            <Activity size={32} color="var(--primary)" />
          </div>
          <h1 className="title-gradient">Vitalis</h1>
          <p className="sub-label">Elder Health Monitoring System</p>
        </div>

        {/* Tabs */}
        <div className="auth-tabs">
          <button
            type="button"
            className={isLogin ? 'active' : ''}
            onClick={() => { setIsLogin(true); setError(''); setSuccess(''); }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={!isLogin ? 'active' : ''}
            onClick={() => { setIsLogin(false); setError(''); setSuccess(''); }}
          >
            Register
          </button>
        </div>

        {/* Messages */}
        {error && (
          <div style={{
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            color: 'var(--danger)',
            fontSize: '0.85rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <Shield size={16} /> {error}
          </div>
        )}
        {success && (
          <div style={{
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            background: 'rgba(74, 222, 128, 0.1)',
            border: '1px solid rgba(74, 222, 128, 0.25)',
            color: 'var(--primary)',
            fontSize: '0.85rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}>
            <Activity size={16} /> {success}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit}>
          {!isLogin && (
            <div className="input-group">
              <label><User size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} /> Full Name</label>
              <input
                id="register-name"
                type="text"
                placeholder="John Doe"
                required
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
          )}

          <div className="input-group">
            <label><Mail size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} /> Email</label>
            <input
              id="login-email"
              type="email"
              placeholder="john@example.com"
              required
              value={formData.email}
              onChange={e => setFormData({ ...formData, email: e.target.value })}
            />
          </div>

          <div className="input-group">
            <label><Lock size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} /> Password</label>
            <input
              id="login-password"
              type="password"
              placeholder="••••••••"
              required
              value={formData.password}
              onChange={e => setFormData({ ...formData, password: e.target.value })}
            />
          </div>

          {!isLogin && (
            <div className="input-group">
              <label><Shield size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} /> Role</label>
              <select
                id="register-role"
                onChange={e => setFormData({ ...formData, role: e.target.value })}
                value={formData.role}
              >
                <option value="Care Manager">Care Manager</option>
                <option value="Parent">Parent</option>
                <option value="Child">Child</option>
              </select>
            </div>
          )}

          <button
            id="auth-submit"
            type="submit"
            disabled={loading}
            style={{ opacity: loading ? 0.7 : 1 }}
          >
            {loading ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="loader-dot" style={{ width: 6, height: 6, borderRadius: '50%', background: '#0a0e1a', animation: 'loaderBounce 0.6s infinite alternate' }}></span>
                Processing...
              </span>
            ) : (
              isLogin ? 'Access Dashboard' : 'Create Account'
            )}
          </button>
        </form>

        {/* Footer */}
        <div className="auth-footer">
          <p>Secure authentication powered by JWT</p>
        </div>
      </div>
    </div>
  );
}
