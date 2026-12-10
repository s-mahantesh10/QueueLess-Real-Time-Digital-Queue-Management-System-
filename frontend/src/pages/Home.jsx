import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import {
  Ticket,
  Clock,
  ShieldCheck,
  Building,
  CheckCircle,
  ArrowRight,
  MapPin,
  Smartphone,
  Users,
} from 'lucide-react';

const Home = () => {
  const { isAuthenticated, user, getDashboardRoute } = useAuth();

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      {/* Hero Section */}
      <section style={{
        padding: '70px 20px 60px',
        textAlign: 'center',
        background: 'linear-gradient(180deg, #ffffff 0%, #eff6ff 100%)',
        borderBottom: '1px solid #e2e8f0'
      }}>
        <div style={{ maxWidth: '860px', margin: '0 auto' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            background: '#dbeafe',
            color: '#1d4ed8',
            padding: '6px 16px',
            borderRadius: '9999px',
            fontSize: '13px',
            fontWeight: 700,
            marginBottom: '20px'
          }}>
            ⚡ Real-Time Digital Queue Management Platform
          </div>

          <h1 style={{
            fontSize: '44px',
            fontWeight: 800,
            color: '#0f172a',
            lineHeight: 1.2,
            letterSpacing: '-1px',
            marginBottom: '18px'
          }}>
            Eliminate Long Physical Queues in Hospitals, Banks & Public Offices
          </h1>

          <p style={{
            fontSize: '18px',
            color: '#475569',
            lineHeight: 1.6,
            marginBottom: '32px'
          }}>
            QueueLess allows customers to book digital tokens, monitor live waiting positions in real-time, and arrive just in time for service.
          </p>

          <div style={{ display: 'flex', gap: '14px', justifyContent: 'center', flexWrap: 'wrap' }}>
            {isAuthenticated ? (
              <Link
                to={getDashboardRoute()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '14px 28px',
                  borderRadius: '10px',
                  background: '#2563eb',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '16px',
                  textDecoration: 'none',
                  boxShadow: '0 4px 12px rgba(37,99,235,0.25)'
                }}
              >
                Go to Your Dashboard <ArrowRight size={18} />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '14px 28px',
                    borderRadius: '10px',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '16px',
                    textDecoration: 'none',
                    boxShadow: '0 4px 12px rgba(37,99,235,0.25)'
                  }}
                >
                  Get Started Free <ArrowRight size={18} />
                </Link>

                <Link
                  to="/login"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '14px 24px',
                    borderRadius: '10px',
                    background: '#ffffff',
                    color: '#334155',
                    border: '1.5px solid #cbd5e1',
                    fontWeight: 700,
                    fontSize: '16px',
                    textDecoration: 'none'
                  }}
                >
                  Sign In to Account
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Feature Cards */}
      <section style={{ maxWidth: '1280px', margin: '0 auto', width: '100%', padding: '60px 20px' }}>
        <h2 style={{ fontSize: '28px', fontWeight: 800, textAlign: 'center', color: '#0f172a', marginBottom: '40px' }}>
          Role-Based Ecosystem Built for Every Stakeholder
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
          {/* Customer */}
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '32px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px' }}>
              <Smartphone size={24} />
            </div>
            <h3 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', marginBottom: '10px' }}>
              For Customers
            </h3>
            <p style={{ color: '#64748b', fontSize: '15px', lineHeight: 1.6 }}>
              Book digital tokens from your phone, view estimated waiting time, track your queue position live with Socket.IO, and receive email/SMS turn alerts.
            </p>
          </div>

          {/* Service Provider */}
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '32px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#ecfdf5', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px' }}>
              <Building size={24} />
            </div>
            <h3 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', marginBottom: '10px' }}>
              For Service Providers
            </h3>
            <p style={{ color: '#64748b', fontSize: '15px', lineHeight: 1.6 }}>
              Manage multiple service counters, dispatch tokens sequentially, call customers, skip absentees, and monitor daily and monthly service analytics.
            </p>
          </div>

          {/* Administrator */}
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '32px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#fef2f2', color: '#b91c1c', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '20px' }}>
              <ShieldCheck size={24} />
            </div>
            <h3 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', marginBottom: '10px' }}>
              For Platform Admins
            </h3>
            <p style={{ color: '#64748b', fontSize: '15px', lineHeight: 1.6 }}>
              Review and approve newly registered service providers, manage platform integrity, monitor live system queues, and generate audit reports.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer style={{ marginTop: 'auto', background: '#ffffff', borderTop: '1px solid #e2e8f0', padding: '24px 20px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
        QueueLess – Real-Time Digital Queue Management System • Full-Stack Production Implementation
      </footer>
    </div>
  );
};

export default Home;
