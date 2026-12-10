import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import Navbar from '../../components/Navbar';
import api from '../../services/api';
import {
  ShieldCheck,
  Users,
  Building,
  CheckCircle,
  XCircle,
  Clock,
  Ticket,
  AlertCircle,
  RefreshCw,
  Eye,
} from 'lucide-react';

const AdminDashboard = () => {
  const { user } = useAuth();
  const [dashboardData, setDashboardData] = useState(null);
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [actionMessage, setActionMessage] = useState('');

  const fetchAdminData = async () => {
    try {
      setLoading(true);
      const [dashRes, provRes] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/admin/providers?status=all'),
      ]);

      if (dashRes.success) setDashboardData(dashRes.data);
      if (provRes.success) setProviders(provRes.data);
    } catch (err) {
      console.error('Error fetching admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  const handleUpdateStatus = async (providerId, newStatus) => {
    try {
      setProcessingId(providerId);
      setActionMessage('');
      const reason = newStatus === 'rejected' ? 'Documentation did not satisfy verification criteria' : '';

      const res = await api.put(`/admin/providers/${providerId}/status`, {
        status: newStatus,
        rejectionReason: reason,
      });

      setActionMessage(res.message || `Provider successfully ${newStatus}!`);
      await fetchAdminData();
    } catch (err) {
      setActionMessage(err.message || 'Failed to update provider status.');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ flex: 1, maxWidth: '1280px', margin: '0 auto', width: '100%', padding: '28px 20px' }}>
        {/* Admin Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '24px'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h1 style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a' }}>
                Master Administrator Console
              </h1>
              <span style={{
                background: '#fef2f2',
                color: '#b91c1c',
                border: '1px solid #fecaca',
                padding: '3px 10px',
                borderRadius: '9999px',
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase'
              }}>
                Security Level 1 (Full Access)
              </span>
            </div>
            <p style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>
              Logged in as Master Administrator ({user?.email})
            </p>
          </div>

          <button
            onClick={fetchAdminData}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '8px',
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              fontSize: '13px',
              fontWeight: 600,
              color: '#334155'
            }}
          >
            <RefreshCw size={14} className={loading ? 'spinner' : ''} /> Refresh Records
          </button>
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

        {/* Global Statistics Cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '16px',
          marginBottom: '28px'
        }}>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Registered Customers</span>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#2563eb', marginTop: '6px' }}>
              {dashboardData?.stats?.totalCustomers ?? 0}
            </div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Pending Provider Reviews</span>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#f59e0b', marginTop: '6px' }}>
              {dashboardData?.stats?.pendingProviders ?? 0}
            </div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Approved Providers</span>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#10b981', marginTop: '6px' }}>
              {dashboardData?.stats?.approvedProviders ?? 0}
            </div>
          </div>
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Total Tokens Generated</span>
            <div style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', marginTop: '6px' }}>
              {dashboardData?.stats?.totalTokensAllTime ?? 0}
            </div>
          </div>
        </div>

        {/* Service Provider Approvals Table */}
        <div style={{
          background: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          padding: '24px',
          marginBottom: '28px'
        }}>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', marginBottom: '16px' }}>
            Service Provider Applications & Approval Controls
          </h2>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0', color: '#475569' }}>
                  <th style={{ padding: '12px 16px' }}>Organization</th>
                  <th style={{ padding: '12px 16px' }}>Category</th>
                  <th style={{ padding: '12px 16px' }}>Authorized Officer</th>
                  <th style={{ padding: '12px 16px' }}>Registration / Tax</th>
                  <th style={{ padding: '12px 16px' }}>Status</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Admin Actions</th>
                </tr>
              </thead>
              <tbody>
                {providers && providers.length > 0 ? (
                  providers.map((prov) => (
                    <tr key={prov._id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '14px 16px' }}>
                        <strong style={{ color: '#0f172a' }}>{prov.organizationName}</strong>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>{prov.contactEmail}</div>
                      </td>
                      <td style={{ padding: '14px 16px', textTransform: 'capitalize' }}>
                        {prov.category}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        {prov.user?.name || 'N/A'}
                        <div style={{ fontSize: '12px', color: '#64748b' }}>{prov.user?.phoneNumber || 'N/A'}</div>
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: '13px', color: '#475569' }}>
                        {prov.registrationNumber || 'Pending'}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <span style={{
                          padding: '3px 8px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          background:
                            prov.approvalStatus === 'approved'
                              ? '#ecfdf5'
                              : prov.approvalStatus === 'pending'
                              ? '#fef3c7'
                              : '#fef2f2',
                          color:
                            prov.approvalStatus === 'approved'
                              ? '#047857'
                              : prov.approvalStatus === 'pending'
                              ? '#b45309'
                              : '#b91c1c',
                        }}>
                          {prov.approvalStatus}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                          {prov.approvalStatus !== 'approved' && (
                            <button
                              onClick={() => handleUpdateStatus(prov._id, 'approved')}
                              disabled={processingId === prov._id}
                              style={{
                                padding: '6px 12px',
                                background: '#10b981',
                                color: '#ffffff',
                                borderRadius: '6px',
                                fontWeight: 600,
                                fontSize: '12px',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                            >
                              <CheckCircle size={14} /> Approve
                            </button>
                          )}

                          {prov.approvalStatus === 'pending' && (
                            <button
                              onClick={() => handleUpdateStatus(prov._id, 'rejected')}
                              disabled={processingId === prov._id}
                              style={{
                                padding: '6px 12px',
                                background: '#ef4444',
                                color: '#ffffff',
                                borderRadius: '6px',
                                fontWeight: 600,
                                fontSize: '12px',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}
                            >
                              <XCircle size={14} /> Reject
                            </button>
                          )}

                          {prov.approvalStatus === 'approved' && (
                            <button
                              onClick={() => handleUpdateStatus(prov._id, 'suspended')}
                              disabled={processingId === prov._id}
                              style={{
                                padding: '6px 12px',
                                background: '#f59e0b',
                                color: '#ffffff',
                                borderRadius: '6px',
                                fontWeight: 600,
                                fontSize: '12px',
                                cursor: 'pointer'
                              }}
                            >
                              Suspend
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="6" style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>
                      No service providers registered.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AdminDashboard;
