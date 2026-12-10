import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  Building,
  ShieldAlert,
  CheckCircle,
  RefreshCw,
  LogOut,
  Mail,
  FileCheck,
} from 'lucide-react';
import Navbar from '../../components/Navbar';

const PendingApproval = () => {
  const { user, provider, refreshUser, logout } = useAuth();
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState('');
  const navigate = useNavigate();

  const handleCheckStatus = async () => {
    setChecking(true);
    setMessage('');
    try {
      await refreshUser();
      const updatedProvider = JSON.parse(localStorage.getItem('queueless_provider') || '{}');
      if (updatedProvider.approvalStatus === 'approved') {
        navigate('/provider/dashboard', { replace: true });
      } else {
        setMessage('Your account is still awaiting administrator review.');
      }
    } catch {
      setMessage('Could not verify status. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px 16px' }}>
        <div style={{
          maxWidth: '620px',
          width: '100%',
          background: '#ffffff',
          borderRadius: '16px',
          boxShadow: '0 10px 25px -5px rgba(0,0,0,0.06)',
          border: '1px solid #e2e8f0',
          padding: '40px 32px',
          textAlign: 'center'
        }}>
          {/* Status Badge */}
          <div style={{
            width: '68px',
            height: '68px',
            background: '#fef3c7',
            color: '#b45309',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 20px',
            border: '2px solid #fde68a'
          }}>
            <Clock size={36} />
          </div>

          <span style={{
            background: '#fffbeb',
            color: '#b45309',
            border: '1px solid #fde68a',
            padding: '4px 12px',
            borderRadius: '9999px',
            fontSize: '12px',
            fontWeight: 700,
            letterSpacing: '0.5px',
            textTransform: 'uppercase'
          }}>
            Status: PENDING ADMIN REVIEW
          </span>

          <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', margin: '16px 0 8px' }}>
            Account Pending Approval
          </h1>

          <p style={{ color: '#64748b', fontSize: '15px', lineHeight: '1.6', marginBottom: '28px' }}>
            Thank you for registering <strong>{provider?.organizationName || 'your organization'}</strong> on QueueLess.
            In accordance with platform compliance, new service provider accounts must be approved by an administrator before operational features (queue dispatch, counters, and services) are activated.
          </p>

          {message && (
            <div style={{
              background: '#eff6ff',
              color: '#1e40af',
              border: '1px solid #bfdbfe',
              padding: '10px 14px',
              borderRadius: '8px',
              fontSize: '13px',
              marginBottom: '20px'
            }}>
              {message}
            </div>
          )}

          {/* Details Card */}
          <div style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            padding: '20px',
            textAlign: 'left',
            marginBottom: '28px'
          }}>
            <h3 style={{ fontSize: '13px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '14px' }}>
              Registration Summary
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '14px' }}>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>Organization</span>
                <strong style={{ color: '#1e293b' }}>{provider?.organizationName || 'N/A'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>Category</span>
                <strong style={{ color: '#1e293b', textTransform: 'capitalize' }}>{provider?.category || 'General'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>Authorized Officer</span>
                <strong style={{ color: '#1e293b' }}>{user?.name || 'N/A'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '12px' }}>Email</span>
                <strong style={{ color: '#1e293b' }}>{user?.email || 'N/A'}</strong>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
            <button
              onClick={handleCheckStatus}
              disabled={checking}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 20px',
                borderRadius: '8px',
                background: '#2563eb',
                color: '#ffffff',
                fontWeight: 600,
                fontSize: '14px',
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              <RefreshCw size={15} className={checking ? 'spinner' : ''} />
              Check Approval Status
            </button>

            <button
              onClick={handleLogout}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '10px 18px',
                borderRadius: '8px',
                background: '#f1f5f9',
                color: '#334155',
                border: '1px solid #cbd5e1',
                fontWeight: 600,
                fontSize: '14px',
                cursor: 'pointer'
              }}
            >
              <LogOut size={15} />
              Sign Out
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default PendingApproval;
