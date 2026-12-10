import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  Mail,
  Lock,
  User,
  Phone,
  Building,
  Briefcase,
  Globe,
  FileText,
  AlertCircle,
  CheckCircle,
  RefreshCw,
  UserPlus,
} from 'lucide-react';
import '../../styles/auth.css';

const Register = () => {
  const [role, setRole] = useState('customer'); // 'customer' | 'service_provider'

  // Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Service Provider fields
  const [organizationName, setOrganizationName] = useState('');
  const [category, setCategory] = useState('hospital');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [website, setWebsite] = useState('');

  // Status & Feedback
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const { register, getDashboardRoute } = useAuth();
  const navigate = useNavigate();

  // Direct Registration (No OTP step)
  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter your password.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (role === 'service_provider' && (!organizationName || !category)) {
      setError('Please provide organization name and category.');
      return;
    }

    try {
      setLoading(true);
      const payload = {
        name,
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        password,
        role,
        ...(role === 'service_provider' && {
          organizationName,
          category,
          registrationNumber,
          website,
        }),
      };

      const res = await register(payload);
      setSuccess(res.message || 'Account created successfully! Redirecting...');

      setTimeout(() => {
        navigate(getDashboardRoute(res.user, res.provider), { replace: true });
      }, 1000);
    } catch (err) {
      setError(err.message || 'Registration failed. Please check your inputs.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className={`auth-card ${role === 'service_provider' ? 'wide' : ''}`}>
        {/* Header */}
        <div className="auth-header">
          <div className="brand-badge">
            <span style={{ fontSize: '15px' }}>🚀</span> Join QueueLess
          </div>
          <h1 className="auth-title">Create an Account</h1>
          <p className="auth-subtitle">
            {role === 'customer'
              ? 'Book digital tokens, skip the line, and track live positions'
              : 'Register your organization to manage physical queues and counters'}
          </p>
        </div>

        {/* Alerts */}
        {error && (
          <div className="auth-alert error">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>{error}</div>
          </div>
        )}

        {success && (
          <div className="auth-alert success">
            <CheckCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>{success}</div>
          </div>
        )}

        {/* Role Switcher Tabs */}
        <div className="role-tabs">
          <button
            type="button"
            className={`role-tab ${role === 'customer' ? 'active' : ''}`}
            onClick={() => {
              setRole('customer');
              setError('');
            }}
          >
            <User size={15} /> Customer
          </button>
          <button
            type="button"
            className={`role-tab ${role === 'service_provider' ? 'active' : ''}`}
            onClick={() => {
              setRole('service_provider');
              setError('');
            }}
          >
            <Building size={15} /> Service Provider
          </button>
        </div>

        <form onSubmit={handleRegister}>
          {/* Common Fields */}
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <div className="input-group">
              <User className="input-icon" size={18} />
              <input
                type="text"
                className="form-input"
                placeholder="Enter your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Email Address</label>
            <div className="input-group">
              <Mail className="input-icon" size={18} />
              <input
                type="email"
                className="form-input"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Phone Number (Optional)</label>
            <div className="input-group">
              <Phone className="input-icon" size={18} />
              <input
                type="tel"
                className="form-input"
                placeholder="+91 98765 43210"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
            </div>
          </div>

          {/* Service Provider Specific Fields */}
          {role === 'service_provider' && (
            <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid #e2e8f0' }}>
              <h4 style={{ fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '14px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                🏢 Organization Details
              </h4>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Organization / Business Name *</label>
                  <div className="input-group">
                    <Building className="input-icon" size={18} />
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. City Care Hospital"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      required={role === 'service_provider'}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Industry Category *</label>
                  <div className="input-group">
                    <Briefcase className="input-icon" size={18} />
                    <select
                      className="form-input"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      style={{ paddingLeft: '40px' }}
                    >
                      <option value="hospital">Hospital & Healthcare</option>
                      <option value="bank">Bank & Financial Services</option>
                      <option value="government">Government & Municipal Office</option>
                      <option value="salon">Salon & Personal Care</option>
                      <option value="other">Other Service Facility</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Registration / License Number</label>
                  <div className="input-group">
                    <FileText className="input-icon" size={18} />
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Govt reg or license no."
                      value={registrationNumber}
                      onChange={(e) => setRegistrationNumber(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Website (Optional)</label>
                  <div className="input-group">
                    <Globe className="input-icon" size={18} />
                    <input
                      type="url"
                      className="form-input"
                      placeholder="https://example.com"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Password Fields */}
          <div className="form-row" style={{ marginTop: '12px' }}>
            <div className="form-group">
              <label className="form-label">Password</label>
              <div className="input-group">
                <Lock className="input-icon" size={18} />
                <input
                  type="password"
                  className="form-input"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Confirm Password</label>
              <div className="input-group">
                <Lock className="input-icon" size={18} />
                <input
                  type="password"
                  className="form-input"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            className="btn-primary"
            disabled={loading}
            style={{ marginTop: '20px' }}
          >
            {loading ? (
              <>
                <RefreshCw size={18} className="spinner" />
                <span>Creating Account...</span>
              </>
            ) : (
              <>
                <UserPlus size={18} />
                <span>Create Account</span>
              </>
            )}
          </button>
        </form>

        {/* Footer */}
        <div className="auth-footer">
          Already have an account?{' '}
          <Link to="/login" className="auth-link">
            Log in here
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Register;
