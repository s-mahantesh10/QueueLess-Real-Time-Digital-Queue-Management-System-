import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import Navbar from '../../components/Navbar';
import api from '../../services/api';
import {
  Building,
  Users,
  CheckCircle,
  Clock,
  Play,
  SkipForward,
  XCircle,
  PlusCircle,
  RefreshCw,
  QrCode,
  Search,
  ExternalLink,
  Radio,
  CheckCircle2,
  AlertTriangle,
  Pause,
  Power,
  Sliders,
  Phone,
} from 'lucide-react';

const ProviderDashboard = () => {
  const { user, provider } = useAuth();
  const { socket, isConnected, joinCentre, leaveCentre } = useSocket();

  const [centres, setCentres] = useState([]);
  const [selectedCentreId, setSelectedCentreId] = useState('');
  const [stats, setStats] = useState(null);
  const [counters, setCounters] = useState([]);
  const [waitingTokens, setWaitingTokens] = useState([]);
  const [activeServingTokens, setActiveServingTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState({ text: '', type: 'info' });

  // QR Code Verification State
  const [qrInput, setQrInput] = useState('');
  const [verifyingQr, setVerifyingQr] = useState(false);
  const [verifiedToken, setVerifiedToken] = useState(null);
  const [qrError, setQrError] = useState('');

  // Modal dialog states for Skip / Cancel
  const [activeModalToken, setActiveModalToken] = useState(null);
  const [modalActionType, setModalActionType] = useState(''); // 'skip' | 'cancel'
  const [modalReason, setModalReason] = useState('');

  // Fetch initial centres
  useEffect(() => {
    const fetchCentres = async () => {
      try {
        const res = await api.get('/provider/centres');
        if (res.success && res.data && res.data.length > 0) {
          setCentres(res.data);
          setSelectedCentreId(res.data[0]._id);
        }
      } catch (err) {
        console.error('Failed to load service centres:', err);
      }
    };
    fetchCentres();
  }, []);

  // Fetch dashboard queue and counter data for selected facility
  const fetchCentreQueueData = async (centreId) => {
    if (!centreId) return;
    try {
      setLoading(true);
      const [statsRes, queueRes] = await Promise.all([
        api.get('/provider/stats'),
        api.get(`/queue/centre/${centreId}`),
      ]);

      if (statsRes.success) setStats(statsRes.data);
      if (queueRes.success && queueRes.data) {
        setCounters(queueRes.data.counters || []);
        setWaitingTokens(queueRes.data.waitingTokens || []);
        setActiveServingTokens(queueRes.data.activeTokens || []);
      }
    } catch (err) {
      console.error('Error loading provider queue data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedCentreId) {
      fetchCentreQueueData(selectedCentreId);
      joinCentre(selectedCentreId);

      return () => {
        leaveCentre(selectedCentreId);
      };
    }
  }, [selectedCentreId, joinCentre, leaveCentre]);

  // Listen for socket events to auto-refresh queue
  useEffect(() => {
    if (!socket || !selectedCentreId) return;

    const handleQueueChange = () => {
      fetchCentreQueueData(selectedCentreId);
    };

    socket.on('queue_updated', handleQueueChange);
    socket.on('token_status_changed', handleQueueChange);
    socket.on('counter_updated', handleQueueChange);

    return () => {
      socket.off('queue_updated', handleQueueChange);
      socket.off('token_status_changed', handleQueueChange);
      socket.off('counter_updated', handleQueueChange);
    };
  }, [socket, selectedCentreId]);

  // Concurrency-Safe Call Next Customer
  const handleCallNext = async (counterId) => {
    try {
      setActionLoading(true);
      setActionMessage({ text: '', type: 'info' });
      const res = await api.post('/queue/call-next', { counterId });
      setActionMessage({ text: res.message || 'Next customer called.', type: 'success' });
      await fetchCentreQueueData(selectedCentreId);
    } catch (err) {
      setActionMessage({ text: err.message || 'Failed to call customer.', type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  // Start Serving Token
  const handleStartServing = async (tokenId) => {
    try {
      setActionLoading(true);
      setActionMessage({ text: '', type: 'info' });
      const res = await api.post(`/queue/start-serving/${tokenId}`);
      setActionMessage({ text: res.message || 'Customer is now in service.', type: 'success' });
      if (verifiedToken && verifiedToken._id === tokenId) {
        setVerifiedToken(res.data);
      }
      await fetchCentreQueueData(selectedCentreId);
    } catch (err) {
      setActionMessage({ text: err.message || 'Failed to start serving.', type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  // Complete Service
  const handleCompleteService = async (tokenId) => {
    try {
      setActionLoading(true);
      setActionMessage({ text: '', type: 'info' });
      const res = await api.post(`/queue/complete/${tokenId}`);
      setActionMessage({ text: res.message || 'Service completed successfully.', type: 'success' });
      if (verifiedToken && verifiedToken._id === tokenId) {
        setVerifiedToken(res.data);
      }
      await fetchCentreQueueData(selectedCentreId);
    } catch (err) {
      setActionMessage({ text: err.message || 'Failed to complete token.', type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  // Toggle Counter Status
  const handleToggleCounterStatus = async (counterId, newStatus) => {
    try {
      setActionLoading(true);
      setActionMessage({ text: '', type: 'info' });
      const res = await api.put(`/queue/counter/${counterId}/status`, { status: newStatus });
      setActionMessage({ text: res.message || `Counter status updated to ${newStatus}.`, type: 'success' });
      await fetchCentreQueueData(selectedCentreId);
    } catch (err) {
      setActionMessage({ text: err.message || 'Failed to update counter status.', type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  // Open modal for Skip or Cancel
  const openModal = (token, actionType) => {
    setActiveModalToken(token);
    setModalActionType(actionType);
    setModalReason(
      actionType === 'skip'
        ? 'Customer absent when called at counter'
        : 'Customer requested cancellation or documentation incomplete'
    );
  };

  // Execute modal Skip or Cancel
  const handleConfirmModalAction = async () => {
    if (!activeModalToken) return;
    try {
      setActionLoading(true);
      setActionMessage({ text: '', type: 'info' });

      if (modalActionType === 'skip') {
        const res = await api.post(`/queue/skip/${activeModalToken._id}`, { reason: modalReason });
        setActionMessage({ text: res.message || 'Customer marked as skipped.', type: 'success' });
      } else {
        const res = await api.post(`/queue/cancel/${activeModalToken._id}`, { reason: modalReason });
        setActionMessage({ text: res.message || 'Token cancelled by provider.', type: 'success' });
      }

      setActiveModalToken(null);
      setVerifiedToken(null);
      await fetchCentreQueueData(selectedCentreId);
    } catch (err) {
      setActionMessage({ text: err.message || 'Action failed.', type: 'error' });
    } finally {
      setActionLoading(false);
    }
  };

  // QR Code Verification
  const handleVerifyQr = async (e) => {
    e?.preventDefault();
    if (!qrInput.trim()) return;

    try {
      setVerifyingQr(true);
      setQrError('');
      setVerifiedToken(null);

      const res = await api.post('/queue/verify-qr', {
        qrData: qrInput.trim(),
        tokenNumber: qrInput.trim(),
        centreId: selectedCentreId,
      });

      if (res.success && res.data) {
        setVerifiedToken(res.data);
      } else {
        setQrError(res.message || 'No token matching this code.');
      }
    } catch (err) {
      setQrError(err.message || 'Token verification failed. Please check the code.');
    } finally {
      setVerifyingQr(false);
    }
  };

  const selectedCentre = centres.find((c) => c._id === selectedCentreId);

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ flex: 1, maxWidth: '1280px', margin: '0 auto', width: '100%', padding: '28px 20px' }}>
        {/* Header with Organization Details & Status */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '16px',
            marginBottom: '24px',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h1 style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                {provider?.organizationName || 'Service Provider Portal'}
              </h1>
              <span
                style={{
                  background: '#ecfdf5',
                  color: '#047857',
                  border: '1px solid #a7f3d0',
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  fontSize: '11px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                }}
              >
                Approved Account
              </span>
            </div>
            <p style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>
              Category: <strong style={{ textTransform: 'capitalize' }}>{provider?.category}</strong> • Officer:{' '}
              {user?.name}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {/* Live Socket Sync Pill */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: isConnected ? '#ecfdf5' : '#fef2f2',
                color: isConnected ? '#059669' : '#dc2626',
                border: `1px solid ${isConnected ? '#a7f3d0' : '#fecaca'}`,
                padding: '6px 12px',
                borderRadius: '20px',
                fontSize: '12px',
                fontWeight: 700,
              }}
            >
              <Radio size={14} />
              {isConnected ? 'LIVE QUEUE ENGINE' : 'OFFLINE'}
            </div>

            {/* Launch Public TV Display */}
            {selectedCentreId && (
              <Link
                to={`/display/${selectedCentreId}`}
                target="_blank"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: '#0f172a',
                  color: '#ffffff',
                  padding: '8px 14px',
                  borderRadius: '8px',
                  fontSize: '13px',
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                <ExternalLink size={14} /> Waiting Room TV Screen
              </Link>
            )}

            {/* Refresh Button */}
            <button
              onClick={() => fetchCentreQueueData(selectedCentreId)}
              disabled={loading}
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
                color: '#334155',
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>

        {/* Facility Selector */}
        {centres.length > 1 && (
          <div
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '12px 18px',
              marginBottom: '20px',
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
            }}
          >
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#334155' }}>
              Select Service Facility:
            </span>
            <select
              value={selectedCentreId}
              onChange={(e) => setSelectedCentreId(e.target.value)}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              {centres.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.branchCode || 'Main'})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Action Message Banner */}
        {actionMessage.text && (
          <div
            style={{
              background: actionMessage.type === 'error' ? '#fef2f2' : '#f0fdf4',
              color: actionMessage.type === 'error' ? '#991b1b' : '#15803d',
              border: `1px solid ${actionMessage.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
              padding: '12px 16px',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: 600,
              marginBottom: '20px',
            }}
          >
            {actionMessage.text}
          </div>
        )}

        {/* Real-Time Live Stats Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '16px',
            marginBottom: '28px',
          }}
        >
          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              Waiting In Queue
            </span>
            <div style={{ fontSize: '30px', fontWeight: 900, color: '#f59e0b', marginTop: '6px' }}>
              {waitingTokens.length}
            </div>
            <span style={{ fontSize: '12px', color: '#64748b' }}>Pending customer tokens</span>
          </div>

          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              Currently Serving
            </span>
            <div style={{ fontSize: '30px', fontWeight: 900, color: '#2563eb', marginTop: '6px' }}>
              {activeServingTokens.length}
            </div>
            <span style={{ fontSize: '12px', color: '#64748b' }}>Active at counters</span>
          </div>

          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              Completed Today
            </span>
            <div style={{ fontSize: '30px', fontWeight: 900, color: '#10b981', marginTop: '6px' }}>
              {stats?.today?.completed ?? 0}
            </div>
            <span style={{ fontSize: '12px', color: '#64748b' }}>Attended successfully</span>
          </div>

          <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              Total Tokens Today
            </span>
            <div style={{ fontSize: '30px', fontWeight: 900, color: '#0f172a', marginTop: '6px' }}>
              {stats?.today?.totalToday ?? 0}
            </div>
            <span style={{ fontSize: '12px', color: '#64748b' }}>Total booked tokens</span>
          </div>
        </div>

        {/* QR Code Verification & Scanner Box */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '24px',
            marginBottom: '28px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.03)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <QrCode size={22} color="#2563eb" />
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Instant QR Code Verification & Token Lookup
              </h2>
              <p style={{ color: '#64748b', fontSize: '13px', margin: '2px 0 0' }}>
                Scan or paste customer QR pass JSON payload or type the token number (e.g. MAIN-CARD-001)
              </p>
            </div>
          </div>

          <form onSubmit={handleVerifyQr} style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <input
              type="text"
              placeholder="Paste scanned QR payload or enter token number..."
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              style={{
                flex: 1,
                minWidth: '260px',
                padding: '10px 14px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '14px',
              }}
            />
            <button
              type="submit"
              disabled={verifyingQr || !qrInput.trim()}
              style={{
                padding: '10px 20px',
                borderRadius: '8px',
                background: '#2563eb',
                color: '#ffffff',
                fontWeight: 600,
                fontSize: '14px',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Search size={16} /> {verifyingQr ? 'Verifying...' : 'Verify Token'}
            </button>
          </form>

          {qrError && (
            <div
              style={{
                background: '#fef2f2',
                color: '#b91c1c',
                border: '1px solid #fecaca',
                padding: '10px 14px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 600,
                marginTop: '14px',
              }}
            >
              {qrError}
            </div>
          )}

          {/* Verified Token Card with Quick Actions */}
          {verifiedToken && (
            <div
              style={{
                marginTop: '20px',
                background: '#f0f9ff',
                border: '1.5px solid #bfdbfe',
                borderRadius: '12px',
                padding: '20px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '12px',
                  borderBottom: '1px solid #bfdbfe',
                  paddingBottom: '14px',
                  marginBottom: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      background: '#2563eb',
                      color: '#ffffff',
                      fontSize: '20px',
                      fontWeight: 900,
                      padding: '4px 14px',
                      borderRadius: '8px',
                      letterSpacing: '1px',
                    }}
                  >
                    {verifiedToken.tokenNumber}
                  </div>
                  <div>
                    <h4 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                      {verifiedToken.user?.name || 'Customer'}
                    </h4>
                    <span style={{ fontSize: '12px', color: '#475569' }}>
                      Phone: {verifiedToken.user?.phoneNumber || 'N/A'} • Service: {verifiedToken.service?.name}
                    </span>
                  </div>
                </div>

                <span
                  style={{
                    background: '#ffffff',
                    border: '1px solid #bfdbfe',
                    color: '#2563eb',
                    fontSize: '12px',
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '6px',
                    textTransform: 'uppercase',
                  }}
                >
                  Status: {verifiedToken.status}
                </span>
              </div>

              {/* Action Buttons for Verified Token */}
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {verifiedToken.status === 'calling' && (
                  <button
                    onClick={() => handleStartServing(verifiedToken._id)}
                    disabled={actionLoading}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '6px',
                      background: '#2563eb',
                      color: '#ffffff',
                      fontWeight: 600,
                      fontSize: '13px',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    Start Serving
                  </button>
                )}

                {verifiedToken.status === 'serving' && (
                  <button
                    onClick={() => handleCompleteService(verifiedToken._id)}
                    disabled={actionLoading}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '6px',
                      background: '#10b981',
                      color: '#ffffff',
                      fontWeight: 600,
                      fontSize: '13px',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    Mark Service Completed
                  </button>
                )}

                {['waiting', 'calling'].includes(verifiedToken.status) && (
                  <button
                    onClick={() => openModal(verifiedToken, 'skip')}
                    disabled={actionLoading}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '6px',
                      background: '#fef3c7',
                      color: '#b45309',
                      border: '1px solid #fde68a',
                      fontWeight: 600,
                      fontSize: '13px',
                      cursor: 'pointer',
                    }}
                  >
                    Skip Customer
                  </button>
                )}

                {['waiting', 'calling'].includes(verifiedToken.status) && (
                  <button
                    onClick={() => openModal(verifiedToken, 'cancel')}
                    disabled={actionLoading}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '6px',
                      background: '#fef2f2',
                      color: '#dc2626',
                      border: '1px solid #fecaca',
                      fontWeight: 600,
                      fontSize: '13px',
                      cursor: 'pointer',
                    }}
                  >
                    Cancel Token
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Counter Management & Operations */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '24px',
            marginBottom: '28px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.03)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Active Service Counters & Dispatch
              </h2>
              <p style={{ color: '#64748b', fontSize: '13px', margin: '2px 0 0' }}>
                Control counter availability, call next customers, and manage active consultations
              </p>
            </div>
          </div>

          {counters && counters.length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '18px' }}>
              {counters.map((counter) => {
                const isBusy = !!counter.currentServingToken;
                const assignedToken = counter.currentServingToken;

                return (
                  <div
                    key={counter._id}
                    style={{
                      border: isBusy ? '2px solid #93c5fd' : '1.5px solid #e2e8f0',
                      borderRadius: '14px',
                      padding: '22px',
                      background: isBusy ? '#f0f9ff' : '#ffffff',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '12px',
                      }}
                    >
                      <div>
                        <span
                          style={{
                            background: '#2563eb',
                            color: '#ffffff',
                            fontWeight: 800,
                            fontSize: '12px',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            marginRight: '8px',
                          }}
                        >
                          #{counter.counterNumber}
                        </span>
                        <strong style={{ fontSize: '16px', color: '#0f172a' }}>{counter.counterName}</strong>
                      </div>

                      {/* Status Toggle Selector */}
                      <select
                        value={counter.status}
                        onChange={(e) => handleToggleCounterStatus(counter._id, e.target.value)}
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          padding: '4px 8px',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          background:
                            counter.status === 'active'
                              ? '#ecfdf5'
                              : counter.status === 'paused'
                              ? '#fffbeb'
                              : '#f1f5f9',
                          color:
                            counter.status === 'active'
                              ? '#047857'
                              : counter.status === 'paused'
                              ? '#b45309'
                              : '#64748b',
                          textTransform: 'uppercase',
                        }}
                      >
                        <option value="active">Active (Open)</option>
                        <option value="paused">Paused (Break)</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>

                    <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '16px' }}>
                      Staff: <strong>{counter.staffName || 'Officer'}</strong>
                    </p>

                    {/* Current Token Box */}
                    <div
                      style={{
                        background: '#ffffff',
                        border: '1px dashed #cbd5e1',
                        borderRadius: '10px',
                        padding: '14px',
                        marginBottom: '16px',
                        textAlign: 'center',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          color: '#64748b',
                          textTransform: 'uppercase',
                          letterSpacing: '0.5px',
                        }}
                      >
                        Currently At Counter
                      </span>

                      {assignedToken ? (
                        <div style={{ marginTop: '6px' }}>
                          <div style={{ fontSize: '26px', fontWeight: 900, color: '#2563eb', letterSpacing: '1px' }}>
                            {assignedToken.tokenNumber}
                          </div>
                          <span style={{ fontSize: '13px', color: '#334155', fontWeight: 600 }}>
                            {assignedToken.user?.name || 'Customer'}
                          </span>
                          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                            Status: <strong style={{ textTransform: 'uppercase' }}>{assignedToken.status}</strong>
                          </div>
                        </div>
                      ) : (
                        <div style={{ color: '#94a3b8', fontSize: '16px', fontWeight: 600, padding: '10px 0' }}>
                          Counter Idle
                        </div>
                      )}
                    </div>

                    {/* Counter Actions */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {/* Call Next Button (Concurrency-Safe) */}
                      {!assignedToken && (
                        <button
                          onClick={() => handleCallNext(counter._id)}
                          disabled={actionLoading || counter.status !== 'active'}
                          style={{
                            width: '100%',
                            padding: '10px',
                            borderRadius: '8px',
                            background: counter.status === 'active' ? '#2563eb' : '#94a3b8',
                            color: '#ffffff',
                            fontWeight: 700,
                            fontSize: '13px',
                            border: 'none',
                            cursor: counter.status === 'active' ? 'pointer' : 'not-allowed',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                          }}
                        >
                          <Play size={15} /> Call Next Customer
                        </button>
                      )}

                      {/* When assigned token is calling */}
                      {assignedToken && assignedToken.status === 'calling' && (
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            onClick={() => handleStartServing(assignedToken._id)}
                            disabled={actionLoading}
                            style={{
                              flex: 1,
                              padding: '10px',
                              borderRadius: '8px',
                              background: '#2563eb',
                              color: '#ffffff',
                              fontWeight: 700,
                              fontSize: '13px',
                              border: 'none',
                              cursor: 'pointer',
                            }}
                          >
                            Start Serving
                          </button>
                          <button
                            onClick={() => openModal(assignedToken, 'skip')}
                            disabled={actionLoading}
                            style={{
                              padding: '10px 14px',
                              borderRadius: '8px',
                              background: '#fef3c7',
                              color: '#b45309',
                              border: '1px solid #fde68a',
                              fontWeight: 700,
                              fontSize: '13px',
                              cursor: 'pointer',
                            }}
                          >
                            Skip Absent
                          </button>
                        </div>
                      )}

                      {/* When assigned token is serving */}
                      {assignedToken && assignedToken.status === 'serving' && (
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button
                            onClick={() => handleCompleteService(assignedToken._id)}
                            disabled={actionLoading}
                            style={{
                              flex: 1,
                              padding: '10px',
                              borderRadius: '8px',
                              background: '#10b981',
                              color: '#ffffff',
                              fontWeight: 700,
                              fontSize: '13px',
                              border: 'none',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                            }}
                          >
                            <CheckCircle2 size={16} /> Complete Service
                          </button>
                          <button
                            onClick={() => openModal(assignedToken, 'cancel')}
                            disabled={actionLoading}
                            style={{
                              padding: '10px 14px',
                              borderRadius: '8px',
                              background: '#fef2f2',
                              color: '#dc2626',
                              border: '1px solid #fecaca',
                              fontWeight: 700,
                              fontSize: '13px',
                              cursor: 'pointer',
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
              No service counters created yet.
            </div>
          )}
        </div>

        {/* Live Waiting Queue Table */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '24px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.03)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Live Waiting Queue ({waitingTokens.length} in line)
              </h2>
              <p style={{ color: '#64748b', fontSize: '13px', margin: '2px 0 0' }}>
                All eligible tokens waiting in sequence order
              </p>
            </div>
          </div>

          {waitingTokens && waitingTokens.length > 0 ? (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e2e8f0', color: '#64748b' }}>
                    <th style={{ padding: '12px 14px' }}>Pos</th>
                    <th style={{ padding: '12px 14px' }}>Token #</th>
                    <th style={{ padding: '12px 14px' }}>Customer</th>
                    <th style={{ padding: '12px 14px' }}>Phone</th>
                    <th style={{ padding: '12px 14px' }}>Service</th>
                    <th style={{ padding: '12px 14px' }}>Est. Wait</th>
                    <th style={{ padding: '12px 14px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {waitingTokens.map((t, idx) => (
                    <tr
                      key={t._id}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        background: idx === 0 ? '#f0f9ff' : 'transparent',
                      }}
                    >
                      <td style={{ padding: '14px', fontWeight: 800, color: '#2563eb' }}>
                        #{idx + 1}
                      </td>
                      <td style={{ padding: '14px', fontWeight: 800, color: '#0f172a' }}>
                        {t.tokenNumber}
                      </td>
                      <td style={{ padding: '14px', fontWeight: 600, color: '#334155' }}>
                        {t.user?.name || 'Customer'}
                      </td>
                      <td style={{ padding: '14px', color: '#64748b' }}>
                        {t.user?.phoneNumber || '—'}
                      </td>
                      <td style={{ padding: '14px', color: '#475569' }}>
                        {t.service?.name}
                      </td>
                      <td style={{ padding: '14px', color: '#64748b' }}>
                        ~{t.estimatedWaitMinutes || 0} mins
                      </td>
                      <td style={{ padding: '14px', textAlign: 'right' }}>
                        <button
                          onClick={() => openModal(t, 'cancel')}
                          style={{
                            padding: '4px 10px',
                            borderRadius: '4px',
                            background: '#fef2f2',
                            color: '#dc2626',
                            border: '1px solid #fecaca',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          Cancel
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
              No customers currently waiting in line.
            </div>
          )}
        </div>
      </main>

      {/* Skip / Cancel Modal Dialog */}
      {activeModalToken && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(15, 23, 42, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              maxWidth: '440px',
              width: '100%',
              padding: '24px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            }}
          >
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '50%',
                background: modalActionType === 'skip' ? '#fef3c7' : '#fef2f2',
                color: modalActionType === 'skip' ? '#d97706' : '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
            >
              <AlertTriangle size={24} />
            </div>

            <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', textAlign: 'center', margin: '0 0 8px' }}>
              {modalActionType === 'skip' ? 'Skip Absent Customer' : 'Cancel Token by Provider'}
            </h3>
            <p style={{ color: '#64748b', fontSize: '13px', textAlign: 'center', marginBottom: '18px' }}>
              Token #{activeModalToken.tokenNumber} ({activeModalToken.user?.name || 'Customer'})
            </p>

            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                Reason:
              </label>
              <textarea
                value={modalReason}
                onChange={(e) => setModalReason(e.target.value)}
                rows={3}
                style={{
                  width: '100%',
                  padding: '10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '13px',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setActiveModalToken(null)}
                disabled={actionLoading}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  background: '#ffffff',
                  color: '#475569',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleConfirmModalAction}
                disabled={actionLoading}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '8px',
                  border: 'none',
                  background: modalActionType === 'skip' ? '#f59e0b' : '#dc2626',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {actionLoading ? 'Processing...' : `Confirm ${modalActionType === 'skip' ? 'Skip' : 'Cancel'}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProviderDashboard;
