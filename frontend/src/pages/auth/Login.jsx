import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Mail, Lock, LogIn, AlertCircle, CheckCircle, ShieldCheck, User, Building } from 'lucide-react';
import '../../styles/auth.css';

const Login = () => {
  const [activeRoleTab, setActiveRoleTab] = useState('customer'); // 'customer' | 'service_provider' | 'admin'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, getDashboardRoute } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname;
  const searchParams = new URLSearchParams(location.search);
  const isVerifiedSuccess = searchParams.get('verified') === 'true';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please provide both email address and password.');
      return;
    }

    try {
      setLoading(true);
      const res = await login(email, password);

      // Check role expectation: If logged in as customer on admin tab, redirect correctly regardless
      const targetRoute = from || getDashboardRoute(res.user, res.provider);
      navigate(targetRoute, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  // 1-Click Demo Fill for examiners and testing
  const fillDemo = (role) => {
    setError('');
    if (role === 'customer') {
      setActiveRoleTab('customer');
      setEmail('john@customer.com');
      setPassword('Customer@123');
    } else if (role === 'provider_approved') {
      setActiveRoleTab('service_provider');
      setEmail('apollo@provider.com');
      setPassword('Provider@123');
    } else if (role === 'provider_pending') {
      setActiveRoleTab('service_provider');
      setEmail('citycivic@provider.com');
      setPassword('Provider@123');
    } else if (role === 'admin') {
      setActiveRoleTab('admin');
      setEmail('admin@queueless.com');
      setPassword('Admin@123456');
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <div className="brand-badge">
            <span style={{ fontSize: '15px' }}>⚡</span> QueueLess Platform
          </div>
          <h1 className="auth-title">Welcome Back</h1>
          <p className="auth-subtitle">
            Sign in to manage your digital tokens, queues, and service centres
          </p>
        </div>

        {/* Role Tabs */}
        <div className="role-tabs">
          <button
            type="button"
            className={`role-tab ${activeRoleTab === 'customer' ? 'active' : ''}`}
            onClick={() => {
              setActiveRoleTab('customer');
              setError('');
            }}
          >
            <User size={15} /> Customer
          </button>
          <button
            type="button"
            className={`role-tab ${activeRoleTab === 'service_provider' ? 'active' : ''}`}
            onClick={() => {
              setActiveRoleTab('service_provider');
              setError('');
            }}
          >
            <Building size={15} /> Provider
          </button>
          <button
            type="button"
            className={`role-tab ${activeRoleTab === 'admin' ? 'active' : ''}`}
            onClick={() => {
              setActiveRoleTab('admin');
              setError('');
            }}
          >
            <ShieldCheck size={15} /> Admin
          </button>
        </div>

        {/* Success Alert if just verified */}
        {isVerifiedSuccess && (
          <div className="auth-alert success" style={{ background: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0' }}>
            <CheckCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>Email verified successfully! Your account has been created. Please log in below.</div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="auth-alert error">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>{error}</div>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <div className="form-input-wrap">
              <Mail size={16} className="form-icon" />
              <input
                type="email"
                className="form-input has-icon"
                placeholder={
                  activeRoleTab === 'admin'
                    ? 'admin@queueless.com'
                    : activeRoleTab === 'service_provider'
                    ? 'provider@organization.com'
                    : 'your.email@example.com'
                }
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <div className="form-input-wrap">
              <Lock size={16} className="form-icon" />
              <input
                type="password"
                className="form-input has-icon"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
          </div>

          <div className="form-actions">
            <Link
              to="/forgot-password"
              style={{ color: '#2563eb', fontWeight: 500, fontSize: '13px' }}
            >
              Forgot Password?
            </Link>
          </div>

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? (
              <>
                <div
                  className="spinner"
                  style={{
                    width: '16px',
                    height: '16px',
                    border: '2px solid rgba(255,255,255,0.4)',
                    borderTopColor: '#fff',
                    borderRadius: '50%',
                  }}
                />
                Signing In...
              </>
            ) : (
              <>
                <LogIn size={16} /> Sign In
              </>
            )}
          </button>
        </form>

        {/* 1-Click Quick Demo Access */}
        <div className="demo-accounts">
          <div className="demo-title">⚡ 1-Click Quick Demo Fill</div>
          <div className="demo-buttons">
            <button
              type="button"
              className="demo-btn"
              onClick={() => fillDemo('customer')}
            >
              Customer (John)
            </button>
            <button
              type="button"
              className="demo-btn"
              onClick={() => fillDemo('provider_approved')}
            >
              Approved Provider (Apollo)
            </button>
            <button
              type="button"
              className="demo-btn"
              onClick={() => fillDemo('provider_pending')}
            >
              Pending Provider (Civic)
            </button>
            <button
              type="button"
              className="demo-btn"
              onClick={() => fillDemo('admin')}
            >
              Master Admin
            </button>
          </div>
        </div>

        <div className="auth-footer">
          Don't have an account yet?{' '}
          <Link
            to="/register"
            style={{ fontWeight: 600, color: '#2563eb' }}
          >
            Create an Account
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Login;
