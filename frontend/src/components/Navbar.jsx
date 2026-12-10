import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LogOut,
  User,
  Building,
  ShieldCheck,
  Clock,
  LayoutDashboard,
  Calendar,
  AlertCircle,
} from 'lucide-react';

const Navbar = () => {
  const { user, provider, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getRoleBadge = () => {
    if (!user) return null;
    if (user.role === 'admin') {
      return (
        <span style={{
          background: '#fef2f2',
          color: '#b91c1c',
          border: '1px solid #fecaca',
          padding: '2px 8px',
          borderRadius: '9999px',
          fontSize: '11px',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.5px'
        }}>
          Admin
        </span>
      );
    }
    if (user.role === 'service_provider') {
      const isApproved = provider?.approvalStatus === 'approved';
      return (
        <span style={{
          background: isApproved ? '#ecfdf5' : '#fef3c7',
          color: isApproved ? '#047857' : '#b45309',
          border: `1px solid ${isApproved ? '#a7f3d0' : '#fde68a'}`,
          padding: '2px 8px',
          borderRadius: '9999px',
          fontSize: '11px',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.5px'
        }}>
          {isApproved ? 'Provider (Approved)' : 'Provider (Pending)'}
        </span>
      );
    }
    return (
      <span style={{
        background: '#eff6ff',
        color: '#1d4ed8',
        border: '1px solid #bfdbfe',
        padding: '2px 8px',
        borderRadius: '9999px',
        fontSize: '11px',
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.5px'
      }}>
        Customer
      </span>
    );
  };

  return (
    <header style={{
      background: '#ffffff',
      borderBottom: '1px solid #e2e8f0',
      position: 'sticky',
      top: 0,
      zIndex: 40,
      boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
    }}>
      <div style={{
        maxWidth: '1280px',
        margin: '0 auto',
        padding: '0 20px',
        height: '64px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        {/* Brand Logo */}
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none' }}>
          <div style={{
            width: '36px',
            height: '36px',
            background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
            color: '#fff',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 800,
            fontSize: '18px'
          }}>
            Q
          </div>
          <div>
            <span style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.5px' }}>
              Queue<span style={{ color: '#2563eb' }}>Less</span>
            </span>
          </div>
        </Link>

        {/* Navigation Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {isAuthenticated && user ? (
            <>
              {/* Role specific link */}
              {user.role === 'customer' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <Link
                    to="/customer/dashboard"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '13px',
                      fontWeight: 600,
                      color: '#334155',
                      textDecoration: 'none'
                    }}
                  >
                    <LayoutDashboard size={15} />
                    Dashboard
                  </Link>
                  <Link
                    to="/customer/search"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '13px',
                      fontWeight: 600,
                      color: '#334155',
                      textDecoration: 'none'
                    }}
                  >
                    <Building size={15} />
                    Find Centres
                  </Link>
                  <Link
                    to="/customer/history"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '13px',
                      fontWeight: 600,
                      color: '#334155',
                      textDecoration: 'none'
                    }}
                  >
                    <Clock size={15} />
                    My Tokens
                  </Link>
                  <Link
                    to="/customer/profile"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '13px',
                      fontWeight: 600,
                      color: '#334155',
                      textDecoration: 'none'
                    }}
                  >
                    <User size={15} />
                    Profile
                  </Link>
                </div>
              )}

              {user.role === 'service_provider' && (
                <Link
                  to={provider?.approvalStatus === 'approved' ? '/provider/dashboard' : '/provider/pending'}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '14px',
                    fontWeight: 600,
                    color: '#334155',
                    textDecoration: 'none'
                  }}
                >
                  <Building size={16} />
                  Provider Portal
                </Link>
              )}

              {user.role === 'admin' && (
                <Link
                  to="/admin/dashboard"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '14px',
                    fontWeight: 600,
                    color: '#b91c1c',
                    textDecoration: 'none'
                  }}
                >
                  <ShieldCheck size={16} />
                  Admin Console
                </Link>
              )}

              {/* User details and Role Badge */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '4px 12px',
                background: '#f8fafc',
                borderRadius: '8px',
                border: '1px solid #e2e8f0'
              }}>
                <div style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  background: '#e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#475569'
                }}>
                  <User size={16} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>
                    {user.name}
                  </span>
                  <div style={{ marginTop: '2px' }}>
                    {getRoleBadge()}
                  </div>
                </div>
              </div>

              {/* Logout Button */}
              <button
                onClick={handleLogout}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  borderRadius: '6px',
                  background: '#fef2f2',
                  color: '#b91c1c',
                  border: '1px solid #fecaca',
                  fontSize: '13px',
                  fontWeight: 600,
                  transition: 'all 0.2s'
                }}
                title="Logout from QueueLess"
              >
                <LogOut size={15} />
                Logout
              </button>
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Link
                to="/login"
                style={{
                  fontSize: '14px',
                  fontWeight: 600,
                  color: '#334155',
                  padding: '8px 16px',
                  textDecoration: 'none'
                }}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                style={{
                  fontSize: '14px',
                  fontWeight: 600,
                  color: '#ffffff',
                  background: '#2563eb',
                  padding: '8px 18px',
                  borderRadius: '6px',
                  textDecoration: 'none'
                }}
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
