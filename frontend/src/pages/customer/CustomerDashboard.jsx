import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import { customerService } from '../../services/customerService';
import {
  Ticket,
  Clock,
  CheckCircle,
  MapPin,
  Search,
  PlusCircle,
  ShieldCheck,
  RefreshCw,
  HeartPulse,
  Landmark,
  Building,
  Scissors,
  ArrowRight,
  Bell,
  User,
  ExternalLink,
  XCircle,
} from 'lucide-react';

const CustomerDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancellingTokenId, setCancellingTokenId] = useState(null);
  const [actionMessage, setActionMessage] = useState('');

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const res = await customerService.getDashboard();
      if (res.success) {
        setDashboardData(res.data);
      }
    } catch (err) {
      console.error('Failed to load customer dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleCancelToken = async (tokenId) => {
    if (!window.confirm('Are you sure you want to cancel this active token?')) return;

    try {
      setCancellingTokenId(tokenId);
      setActionMessage('');
      const res = await customerService.cancelToken(tokenId, 'Cancelled by customer from dashboard');
      setActionMessage(res.message || 'Token cancelled successfully.');
      await fetchDashboard();
    } catch (err) {
      setActionMessage(err.message || 'Failed to cancel token.');
    } finally {
      setCancellingTokenId(null);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ flex: 1, maxWidth: '1280px', margin: '0 auto', width: '100%', padding: '28px 20px' }}>
        {/* Welcome Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '24px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{
              width: '54px',
              height: '54px',
              borderRadius: '50%',
              background: '#eff6ff',
              color: '#2563eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '22px',
              fontWeight: 800,
              border: '2px solid #bfdbfe',
              overflow: 'hidden'
            }}>
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                user?.name?.charAt(0) || 'U'
              )}
            </div>
            <div>
              <h1 style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a' }}>
                Welcome back, {user?.name || 'Customer'} 👋
              </h1>
              <p style={{ color: '#64748b', fontSize: '14px', marginTop: '2px' }}>
                Track live queues, discover service centres, and manage your tokens.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={fetchDashboard}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '10px 16px',
                borderRadius: '8px',
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                fontSize: '13px',
                fontWeight: 600,
                color: '#334155',
                cursor: 'pointer'
              }}
            >
              <RefreshCw size={14} className={loading ? 'spinner' : ''} /> Refresh
            </button>
            <Link
              to="/customer/search"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                borderRadius: '8px',
                background: '#2563eb',
                color: '#ffffff',
                fontSize: '14px',
                fontWeight: 600,
                textDecoration: 'none',
                boxShadow: '0 4px 10px rgba(37,99,235,0.2)'
              }}
            >
              <PlusCircle size={16} /> Book Digital Token
            </Link>
          </div>
        </div>

        {actionMessage && (
          <div style={{
            background: '#ecfdf5',
            color: '#065f46',
            border: '1px solid #a7f3d0',
            padding: '12px 16px',
            borderRadius: '8px',
            fontSize: '14px',
            marginBottom: '20px'
          }}>
            {actionMessage}
          </div>
        )}

        {/* Key Metrics Overview */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '16px',
          marginBottom: '28px'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '14px',
            padding: '20px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 4px rgba(0,0,0,0.03)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}>Active Tokens</span>
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Ticket size={18} />
              </div>
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#2563eb', marginTop: '10px' }}>
              {dashboardData?.stats?.activeCount ?? 0}
            </div>
            <span style={{ fontSize: '12px', color: '#64748b', marginTop: '4px', display: 'block' }}>
              Live in queue right now
            </span>
          </div>

          <div style={{
            background: '#ffffff',
            borderRadius: '14px',
            padding: '20px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 4px rgba(0,0,0,0.03)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}>Completed Services</span>
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#ecfdf5', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CheckCircle size={18} />
              </div>
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#10b981', marginTop: '10px' }}>
              {dashboardData?.stats?.totalCompleted ?? 0}
            </div>
            <span style={{ fontSize: '12px', color: '#64748b', marginTop: '4px', display: 'block' }}>
              Services successfully attended
            </span>
          </div>

          <div style={{
            background: '#ffffff',
            borderRadius: '14px',
            padding: '20px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 4px rgba(0,0,0,0.03)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}>Cancelled / Skipped</span>
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#fef2f2', color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Clock size={18} />
              </div>
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#ef4444', marginTop: '10px' }}>
              {(dashboardData?.stats?.totalCancelled ?? 0) + (dashboardData?.stats?.totalSkipped ?? 0)}
            </div>
            <span style={{ fontSize: '12px', color: '#64748b', marginTop: '4px', display: 'block' }}>
              Cancelled or absent tokens
            </span>
          </div>

          <div style={{
            background: '#ffffff',
            borderRadius: '14px',
            padding: '20px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 4px rgba(0,0,0,0.03)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#64748b' }}>Total Bookings</span>
              <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#f8fafc', color: '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ShieldCheck size={18} />
              </div>
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', marginTop: '10px' }}>
              {dashboardData?.stats?.totalBookings ?? 0}
            </div>
            <span style={{ fontSize: '12px', color: '#64748b', marginTop: '4px', display: 'block' }}>
              All-time lifetime tokens
            </span>
          </div>
        </div>

        {/* Quick Service Discovery Category Shortcuts */}
        <div style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '24px',
          marginBottom: '28px',
          boxShadow: '0 2px 4px rgba(0,0,0,0.03)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div>
              <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                Quick Service Discovery
              </h2>
              <p style={{ color: '#64748b', fontSize: '13px' }}>
                Explore service facilities by category or location
              </p>
            </div>
            <Link to="/customer/search" style={{ fontSize: '13px', fontWeight: 600, color: '#2563eb', textDecoration: 'none' }}>
              View All Facilities →
            </Link>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
            {[
              { id: 'hospital', label: 'Hospitals & Care', icon: <HeartPulse size={22} color="#dc2626" />, bg: '#fef2f2' },
              { id: 'bank', label: 'Banks & Finance', icon: <Landmark size={22} color="#2563eb" />, bg: '#eff6ff' },
              { id: 'government', label: 'Government Offices', icon: <Building size={22} color="#7c3aed" />, bg: '#f5f3ff' },
              { id: 'salon', label: 'Salons & Wellness', icon: <Scissors size={22} color="#db2777" />, bg: '#fdf2f8' },
            ].map((cat) => (
              <div
                key={cat.id}
                onClick={() => navigate(`/customer/search?category=${cat.id}`)}
                style={{
                  background: cat.bg,
                  borderRadius: '12px',
                  padding: '16px',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  border: '1px solid rgba(0,0,0,0.04)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px'
                }}
              >
                <div>{cat.icon}</div>
                <div>
                  <strong style={{ fontSize: '14px', color: '#1e293b', display: 'block' }}>{cat.label}</strong>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>Browse nearby</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Active Tokens Container */}
        <div style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '24px',
          marginBottom: '28px',
          boxShadow: '0 2px 4px rgba(0,0,0,0.03)'
        }}>
          <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', marginBottom: '16px' }}>
            Active Digital Queue Tokens
          </h2>

          {dashboardData?.activeTokens && dashboardData.activeTokens.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {dashboardData.activeTokens.map((token) => (
                <div
                  key={token._id}
                  style={{
                    border: '1.5px solid #bfdbfe',
                    borderRadius: '12px',
                    padding: '20px',
                    background: '#f0f9ff',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '16px'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{
                        background: '#2563eb',
                        color: '#ffffff',
                        fontSize: '18px',
                        fontWeight: 800,
                        padding: '4px 14px',
                        borderRadius: '6px',
                        letterSpacing: '1px'
                      }}>
                        {token.tokenNumber}
                      </span>
                      <span style={{
                        background: token.status === 'calling' ? '#fef3c7' : '#ecfdf5',
                        color: token.status === 'calling' ? '#b45309' : '#047857',
                        border: `1px solid ${token.status === 'calling' ? '#fde68a' : '#a7f3d0'}`,
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: '4px',
                        textTransform: 'uppercase'
                      }}>
                        {token.status === 'calling' ? '⚡ Now Calling!' : 'Waiting In Queue'}
                      </span>
                    </div>

                    <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', marginTop: '10px' }}>
                      {token.serviceCentre?.name || 'Service Centre'}
                    </h3>

                    <p style={{ color: '#475569', fontSize: '13px' }}>
                      Service: <strong>{token.service?.name}</strong> • Counter:{' '}
                      <strong>{token.counter?.counterName || 'Assigning soon'}</strong>
                    </p>
                  </div>

                  {/* Live Position & Cancel action */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                    <div style={{ textAlign: 'center' }}>
                      <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase' }}>Position in Line</span>
                      <div style={{ fontSize: '26px', fontWeight: 800, color: '#2563eb' }}>
                        #{token.queuePosition}
                      </div>
                    </div>

                    <div style={{ textAlign: 'center' }}>
                      <span style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase' }}>Est. Waiting Time</span>
                      <div style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a' }}>
                        ~{token.estimatedWaitMinutes}m
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <Link
                        to={`/customer/live/${token._id}`}
                        style={{
                          padding: '8px 14px',
                          borderRadius: '6px',
                          background: '#2563eb',
                          color: '#ffffff',
                          fontSize: '12px',
                          fontWeight: 700,
                          textAlign: 'center',
                          textDecoration: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                        }}
                      >
                        ⚡ Live Queue & QR
                      </Link>

                      {token.status === 'waiting' && (
                        <button
                          onClick={() => handleCancelToken(token._id)}
                          disabled={cancellingTokenId === token._id}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '6px',
                            background: '#fef2f2',
                            color: '#b91c1c',
                            border: '1px solid #fecaca',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: 'pointer'
                          }}
                        >
                          {cancellingTokenId === token._id ? 'Cancelling...' : 'Cancel Token'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '36px 20px', color: '#64748b' }}>
              <Ticket size={40} color="#94a3b8" style={{ marginBottom: '10px' }} />
              <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#1e293b' }}>No active queue bookings</h4>
              <p style={{ fontSize: '13px', marginTop: '4px', marginBottom: '16px' }}>
                Ready to skip the waiting room? Find a facility and book your digital token now.
              </p>
              <Link
                to="/customer/search"
                style={{
                  padding: '9px 18px',
                  background: '#2563eb',
                  color: '#ffffff',
                  borderRadius: '8px',
                  fontWeight: 600,
                  fontSize: '13px',
                  textDecoration: 'none'
                }}
              >
                Explore Nearby Centres
              </Link>
            </div>
          )}
        </div>

        {/* Two Column Section: Recent Bookings (Left) vs Notifications (Right) */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '24px' }}>
          {/* Recent Bookings */}
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '24px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.03)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a' }}>
                Recent Bookings Activity
              </h2>
              <Link to="/customer/history" style={{ fontSize: '13px', fontWeight: 600, color: '#2563eb', textDecoration: 'none' }}>
                Full History →
              </Link>
            </div>

            {dashboardData?.recentBookings && dashboardData.recentBookings.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {dashboardData.recentBookings.map((b) => (
                  <div
                    key={b._id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '8px',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '13px'
                    }}
                  >
                    <div>
                      <strong style={{ color: '#0f172a' }}>{b.tokenNumber}</strong> • {b.serviceCentre?.name}
                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        {b.service?.name} • {new Date(b.bookingTime || b.createdAt).toLocaleDateString()}
                      </div>
                    </div>

                    <span style={{
                      padding: '2px 8px',
                      borderRadius: '4px',
                      fontSize: '11px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      background:
                        b.status === 'completed' ? '#ecfdf5' : b.status === 'cancelled' ? '#fef2f2' : '#eff6ff',
                      color:
                        b.status === 'completed' ? '#047857' : b.status === 'cancelled' ? '#b91c1c' : '#1d4ed8'
                    }}>
                      {b.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: '#64748b', fontSize: '13px' }}>No previous bookings found.</p>
            )}
          </div>

          {/* Recent Notifications */}
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '24px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.03)'
          }}>
            <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Bell size={17} color="#2563eb" /> In-App Notifications
            </h2>

            {dashboardData?.recentNotifications && dashboardData.recentNotifications.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {dashboardData.recentNotifications.map((notif) => (
                  <div
                    key={notif._id}
                    style={{
                      padding: '12px',
                      borderRadius: '8px',
                      background: notif.isRead ? '#f8fafc' : '#eff6ff',
                      border: `1px solid ${notif.isRead ? '#e2e8f0' : '#bfdbfe'}`,
                      fontSize: '13px'
                    }}
                  >
                    <strong style={{ color: '#0f172a', display: 'block', marginBottom: '2px' }}>
                      {notif.title}
                    </strong>
                    <p style={{ color: '#475569', fontSize: '12px', lineHeight: 1.4 }}>
                      {notif.message}
                    </p>
                    <span style={{ fontSize: '10px', color: '#94a3b8', marginTop: '4px', display: 'block' }}>
                      {new Date(notif.createdAt).toLocaleDateString()} at{' '}
                      {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: '#64748b', fontSize: '13px' }}>No notifications received yet.</p>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default CustomerDashboard;
