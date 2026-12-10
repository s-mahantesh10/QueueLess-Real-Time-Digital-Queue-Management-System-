import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import { useSocket } from '../../context/SocketContext';
import { customerService } from '../../services/customerService';
import {
  Ticket,
  Clock,
  Users,
  CheckCircle2,
  AlertTriangle,
  Bell,
  ArrowLeft,
  Radio,
  MapPin,
  Building2,
  Sparkles,
  XCircle,
  Volume2,
  VolumeX,
  PhoneCall,
  RefreshCw,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

const LiveQueueTracker = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    socket,
    isConnected,
    latestTokenStatus,
    turnApproachingAlert,
    liveQueueData,
    counterUpdate,
    joinCentre,
    leaveCentre,
    clearTurnAlert,
  } = useSocket();

  const [tokenData, setTokenData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('Change of plans');
  const [cancelling, setCancelling] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  // Fetch initial token details
  const fetchToken = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await customerService.getTokenDetails(id);
      if (res.success && res.data) {
        setTokenData(res.data);
      } else {
        setError(res.message || 'Unable to retrieve token details.');
      }
    } catch (err) {
      setError(err.message || 'Failed to load token information.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchToken();
    }
  }, [id]);

  // Join the service centre's real-time room
  useEffect(() => {
    if (tokenData?.serviceCentre?._id) {
      const centreId = tokenData.serviceCentre._id;
      joinCentre(centreId);

      return () => {
        leaveCentre(centreId);
      };
    }
  }, [tokenData?.serviceCentre?._id, joinCentre, leaveCentre]);

  // Handle incoming token status change from Socket.IO
  useEffect(() => {
    if (!latestTokenStatus || !tokenData) return;

    if (
      latestTokenStatus.tokenId === tokenData._id ||
      latestTokenStatus.tokenNumber === tokenData.tokenNumber
    ) {
      setTokenData((prev) => ({
        ...prev,
        status: latestTokenStatus.status || prev.status,
        queuePosition:
          latestTokenStatus.queuePosition !== undefined
            ? latestTokenStatus.queuePosition
            : prev.queuePosition,
        estimatedWaitMinutes:
          latestTokenStatus.estimatedWaitMinutes !== undefined
            ? latestTokenStatus.estimatedWaitMinutes
            : prev.estimatedWaitMinutes,
        counter: latestTokenStatus.counter || prev.counter,
      }));

      // Play chime on calling or serving
      if (soundEnabled && ['calling', 'serving'].includes(latestTokenStatus.status)) {
        try {
          const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.type = 'sine';
          osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
          osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.15); // A5
          gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.6);
          osc.start();
          osc.stop(audioCtx.currentTime + 0.6);
        } catch {
          // Audio autoplay fallback
        }
      }
    }
  }, [latestTokenStatus, soundEnabled]);

  // Handle live facility queue update
  useEffect(() => {
    if (!liveQueueData || !tokenData) return;

    const matchedService =
      tokenData.service?._id === liveQueueData.serviceId ||
      tokenData.service === liveQueueData.serviceId;

    if (matchedService) {
      // Find my position if still in waiting list
      if (liveQueueData.waitingTokens && Array.isArray(liveQueueData.waitingTokens)) {
        const myIndex = liveQueueData.waitingTokens.findIndex(
          (t) => t.id === tokenData._id || t.tokenNumber === tokenData.tokenNumber
        );

        if (myIndex !== -1) {
          const myUpdated = liveQueueData.waitingTokens[myIndex];
          setTokenData((prev) => ({
            ...prev,
            queuePosition: myIndex + 1,
            peopleAhead: myIndex,
            estimatedWaitMinutes: myUpdated.estimatedWaitMinutes,
          }));
        }
      }

      // Update currently serving token in facility
      if (liveQueueData.currentlyServing && liveQueueData.currentlyServing.length > 0) {
        setTokenData((prev) => ({
          ...prev,
          currentServingToken: liveQueueData.currentlyServing[0],
        }));
      }
    }
  }, [liveQueueData]);

  // Handle counter status update
  useEffect(() => {
    if (!counterUpdate || !tokenData) return;
    if (counterUpdate.currentServingToken?.tokenNumber === tokenData.tokenNumber) {
      setTokenData((prev) => ({
        ...prev,
        counter: {
          counterNumber: counterUpdate.counterNumber,
          counterName: `Counter ${counterUpdate.counterNumber}`,
        },
      }));
    }
  }, [counterUpdate]);

  // Handle cancellation
  const handleConfirmCancel = async () => {
    if (!tokenData) return;
    try {
      setCancelling(true);
      const res = await customerService.cancelToken(tokenData._id, cancelReason);
      if (res.success) {
        setTokenData((prev) => ({
          ...prev,
          status: 'cancelled',
          cancellationReason: cancelReason,
        }));
        setShowCancelModal(false);
        setStatusMessage('Your token has been cancelled.');
      }
    } catch (err) {
      alert(err.message || 'Failed to cancel token.');
    } finally {
      setCancelling(false);
    }
  };

  const getStatusConfig = (status) => {
    switch (status) {
      case 'calling':
        return {
          bg: '#fef3c7',
          color: '#92400e',
          border: '#fde68a',
          label: 'Calling Now – Please Proceed to Counter',
          badgeText: 'NOW CALLING',
          isUrgent: true,
        };
      case 'serving':
        return {
          bg: '#ecfdf5',
          color: '#065f46',
          border: '#a7f3d0',
          label: 'Currently In Service',
          badgeText: 'SERVING',
          isUrgent: false,
        };
      case 'completed':
        return {
          bg: '#f0fdf4',
          color: '#15803d',
          border: '#86efac',
          label: 'Service Completed',
          badgeText: 'COMPLETED',
          isUrgent: false,
        };
      case 'skipped':
        return {
          bg: '#fff7ed',
          color: '#c2410c',
          border: '#fed7aa',
          label: 'Skipped (Absent when called)',
          badgeText: 'SKIPPED',
          isUrgent: false,
        };
      case 'cancelled':
        return {
          bg: '#fef2f2',
          color: '#991b1b',
          border: '#fecaca',
          label: 'Cancelled',
          badgeText: 'CANCELLED',
          isUrgent: false,
        };
      case 'waiting':
      default:
        return {
          bg: '#eff6ff',
          color: '#1e40af',
          border: '#bfdbfe',
          label: 'Waiting in Digital Queue',
          badgeText: 'WAITING',
          isUrgent: false,
        };
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
        <Navbar />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ textAlign: 'center' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                border: '3px solid #e2e8f0',
                borderTopColor: '#2563eb',
                borderRadius: '50%',
                animation: 'spin 0.8s linear infinite',
                margin: '0 auto 16px',
              }}
            />
            <p style={{ color: '#64748b', fontSize: '15px', fontWeight: 500 }}>Connecting to live queue stream...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !tokenData) {
    return (
      <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
        <Navbar />
        <div style={{ flex: 1, maxWidth: '600px', margin: '40px auto', padding: '0 20px', width: '100%' }}>
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #fee2e2',
              padding: '32px',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                width: '56px',
                height: '56px',
                background: '#fef2f2',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
                color: '#dc2626',
              }}
            >
              <AlertTriangle size={28} />
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>
              Token Not Found
            </h2>
            <p style={{ color: '#64748b', fontSize: '14px', marginBottom: '24px' }}>
              {error || 'The requested queue token could not be loaded.'}
            </p>
            <Link
              to="/customer/dashboard"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                background: '#2563eb',
                color: '#ffffff',
                padding: '10px 20px',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              <ArrowLeft size={16} /> Return to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const statusConfig = getStatusConfig(tokenData.status);
  const peopleAhead =
    tokenData.peopleAhead !== undefined
      ? tokenData.peopleAhead
      : Math.max((tokenData.queuePosition || 1) - 1, 0);

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ flex: 1, maxWidth: '960px', margin: '0 auto', width: '100%', padding: '28px 20px' }}>
        {/* Navigation & Socket Status Pill */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '20px',
          }}
        >
          <button
            onClick={() => navigate('/customer/dashboard')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              padding: '8px 14px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 600,
              color: '#334155',
              cursor: 'pointer',
            }}
          >
            <ArrowLeft size={16} /> Customer Dashboard
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {/* Live Socket Status Pill */}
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
              <Radio
                size={14}
                style={{
                  animation: isConnected ? 'pulse 1.5s infinite' : 'none',
                }}
              />
              {isConnected ? 'LIVE SYNC ACTIVE' : 'RECONNECTING...'}
            </div>

            {/* Sound notification toggle */}
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              title={soundEnabled ? 'Mute alert sounds' : 'Enable alert chime'}
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                padding: '8px',
                borderRadius: '8px',
                cursor: 'pointer',
                color: soundEnabled ? '#2563eb' : '#94a3b8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>

            {/* Manual refresh */}
            <button
              onClick={fetchToken}
              title="Refresh queue status"
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                padding: '8px',
                borderRadius: '8px',
                cursor: 'pointer',
                color: '#475569',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <RefreshCw size={16} />
            </button>
          </div>
        </div>

        {/* Turn Approaching Pulsing Banner */}
        {(turnApproachingAlert || tokenData.status === 'calling') && (
          <div
            style={{
              background: '#fef3c7',
              border: '2px solid #f59e0b',
              borderRadius: '14px',
              padding: '16px 20px',
              marginBottom: '24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '14px',
              animation: 'bounce 1s infinite alternate',
              boxShadow: '0 4px 12px rgba(245, 158, 11, 0.25)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  background: '#f59e0b',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffffff',
                  flexShrink: 0,
                }}
              >
                <Bell size={22} />
              </div>
              <div>
                <h4 style={{ fontSize: '15px', fontWeight: 800, color: '#78350f', margin: 0 }}>
                  {tokenData.status === 'calling'
                    ? '⚡ YOUR TOKEN IS BEING CALLED RIGHT NOW!'
                    : '⚡ YOUR TURN IS APPROACHING!'}
                </h4>
                <p style={{ fontSize: '13px', color: '#92400e', margin: '3px 0 0' }}>
                  {tokenData.status === 'calling'
                    ? `Please proceed immediately to ${tokenData.counter?.counterName || 'Counter 1'}.`
                    : `You are #${tokenData.queuePosition} in line. Please stay nearby the waiting area.`}
                </p>
              </div>
            </div>
            {clearTurnAlert && (
              <button
                onClick={clearTurnAlert}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#78350f',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: '18px',
                  padding: '4px',
                }}
              >
                ✕
              </button>
            )}
          </div>
        )}

        {statusMessage && (
          <div
            style={{
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              color: '#15803d',
              padding: '12px 18px',
              borderRadius: '10px',
              marginBottom: '20px',
              fontSize: '14px',
              fontWeight: 600,
            }}
          >
            {statusMessage}
          </div>
        )}

        {/* Main Grid: Live Queue Card & QR Pass */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '24px',
          }}
        >
          {/* Left Column: Live Queue Status */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '18px',
              border: '1px solid #e2e8f0',
              padding: '28px',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              {/* Facility & Service Info */}
              <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: '16px', marginBottom: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#64748b', fontSize: '13px' }}>
                  <Building2 size={16} color="#2563eb" />
                  <span>{tokenData.serviceCentre?.name || 'Service Centre'}</span>
                </div>
                <h2 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: '6px 0 2px' }}>
                  {tokenData.service?.name || 'General Service'}
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#64748b', fontSize: '12px' }}>
                  <MapPin size={13} />
                  <span>
                    {tokenData.serviceCentre?.address?.city || ''},{' '}
                    {tokenData.serviceCentre?.address?.state || ''}
                  </span>
                </div>
              </div>

              {/* Status Badge */}
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: statusConfig.bg,
                  color: statusConfig.color,
                  border: `1.5px solid ${statusConfig.border}`,
                  padding: '6px 14px',
                  borderRadius: '20px',
                  fontSize: '12px',
                  fontWeight: 800,
                  letterSpacing: '0.5px',
                  marginBottom: '20px',
                }}
              >
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: statusConfig.color,
                  }}
                />
                {statusConfig.badgeText}
              </div>

              {/* Token Number Display */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '2px dashed #cbd5e1',
                  borderRadius: '14px',
                  padding: '20px',
                  textAlign: 'center',
                  marginBottom: '24px',
                }}
              >
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                  Your Digital Token
                </span>
                <div
                  style={{
                    fontSize: '40px',
                    fontWeight: 900,
                    color: '#2563eb',
                    letterSpacing: '2px',
                    margin: '6px 0',
                  }}
                >
                  {tokenData.tokenNumber}
                </div>
                <span style={{ fontSize: '12px', color: '#475569' }}>
                  Booked for today • Sequence #{tokenData.tokenSequence || 1}
                </span>
              </div>

              {/* Real-Time Live Metrics Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                  gap: '14px',
                  marginBottom: '24px',
                }}
              >
                {/* Metric 1: Queue Position */}
                <div
                  style={{
                    background: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    borderRadius: '12px',
                    padding: '16px',
                    textAlign: 'center',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      color: '#2563eb',
                      fontSize: '12px',
                      fontWeight: 700,
                      marginBottom: '6px',
                    }}
                  >
                    <Users size={16} />
                    <span>Position In Line</span>
                  </div>
                  <div style={{ fontSize: '32px', fontWeight: 900, color: '#1e40af' }}>
                    {tokenData.status === 'waiting'
                      ? `#${tokenData.queuePosition || 1}`
                      : tokenData.status === 'calling'
                      ? 'NOW'
                      : '—'}
                  </div>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>
                    {peopleAhead > 0 ? `${peopleAhead} people ahead of you` : 'You are next in line!'}
                  </span>
                </div>

                {/* Metric 2: Estimated Wait Time */}
                <div
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '16px',
                    textAlign: 'center',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      color: '#475569',
                      fontSize: '12px',
                      fontWeight: 700,
                      marginBottom: '6px',
                    }}
                  >
                    <Clock size={16} />
                    <span>Est. Waiting Time</span>
                  </div>
                  <div style={{ fontSize: '32px', fontWeight: 900, color: '#0f172a' }}>
                    {tokenData.status === 'waiting'
                      ? `~${tokenData.estimatedWaitMinutes || 0}m`
                      : tokenData.status === 'calling'
                      ? '0m'
                      : '—'}
                  </div>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>
                    Approximate dynamic estimate
                  </span>
                </div>
              </div>

              {/* Active Serving Counter & Currently Serving Token */}
              <div
                style={{
                  background: '#f1f5f9',
                  borderRadius: '12px',
                  padding: '14px 18px',
                  marginBottom: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div>
                  <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                    Assigned Counter
                  </span>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
                    {tokenData.counter?.counterName
                      ? `${tokenData.counter.counterName} (Counter #${tokenData.counter.counterNumber})`
                      : 'Assigned on call'}
                  </div>
                </div>

                {tokenData.currentServingToken && (
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                      Currently Serving
                    </span>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#2563eb' }}>
                      {tokenData.currentServingToken.tokenNumber}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Cancel Action (Only eligible when waiting) */}
            {tokenData.status === 'waiting' && (
              <button
                onClick={() => setShowCancelModal(true)}
                style={{
                  width: '100%',
                  background: '#ffffff',
                  border: '1.5px solid #fecaca',
                  color: '#dc2626',
                  padding: '10px',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'background 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <XCircle size={16} /> Cancel My Token
              </button>
            )}
          </div>

          {/* Right Column: Digital QR Token Pass */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '18px',
              border: '1px solid #e2e8f0',
              padding: '28px',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                width: '40px',
                height: '40px',
                background: '#eff6ff',
                color: '#2563eb',
                borderRadius: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '12px',
              }}
            >
              <Ticket size={22} />
            </div>

            <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', marginBottom: '4px' }}>
              Digital Token Pass
            </h3>
            <p style={{ color: '#64748b', fontSize: '12px', maxWidth: '300px', marginBottom: '20px' }}>
              Present this QR code to the service provider counter staff or scanner kiosk when called.
            </p>

            {/* QR Code Container */}
            <div
              style={{
                background: '#ffffff',
                padding: '16px',
                borderRadius: '16px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 8px 16px -4px rgba(0, 0, 0, 0.06)',
                marginBottom: '20px',
              }}
            >
              {(tokenData.qrCodeDataUrl || tokenData.qrCodeUrl) ? (
                <img
                  src={tokenData.qrCodeDataUrl || tokenData.qrCodeUrl}
                  alt={`QR Code for ${tokenData.tokenNumber}`}
                  style={{ width: '200px', height: '200px', display: 'block' }}
                />
              ) : (
                <QRCodeSVG
                  value={JSON.stringify({
                    tokenNumber: tokenData.tokenNumber,
                    service: tokenData.service?.name,
                    id: tokenData._id,
                  })}
                  size={200}
                  level="H"
                  includeMargin={true}
                />
              )}
            </div>

            <div
              style={{
                width: '100%',
                background: '#f8fafc',
                borderRadius: '12px',
                padding: '16px',
                textAlign: 'left',
                fontSize: '12px',
                lineHeight: '1.8',
                color: '#475569',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Customer:</span>
                <strong>{tokenData.user?.name || 'Customer'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Booking Time:</span>
                <strong>{new Date(tokenData.bookingTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Est. Service Duration:</span>
                <strong>~{tokenData.service?.estimatedDurationMinutes || 15} mins</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>Status:</span>
                <strong style={{ color: statusConfig.color, textTransform: 'capitalize' }}>
                  {tokenData.status}
                </strong>
              </div>
            </div>

            <div style={{ marginTop: '20px', width: '100%' }}>
              <Link
                to={`/display/${tokenData.serviceCentre?._id}`}
                target="_blank"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  background: '#f1f5f9',
                  color: '#334155',
                  padding: '10px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: 600,
                  textDecoration: 'none',
                  border: '1px solid #e2e8f0',
                }}
              >
                Open Waiting Room TV Display ↗
              </Link>
            </div>
          </div>
        </div>
      </main>

      {/* Cancellation Modal */}
      {showCancelModal && (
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
              borderRadius: '18px',
              maxWidth: '440px',
              width: '100%',
              padding: '28px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                background: '#fef2f2',
                color: '#dc2626',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
            >
              <AlertTriangle size={24} />
            </div>

            <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', textAlign: 'center', marginBottom: '8px' }}>
              Cancel Token #{tokenData.tokenNumber}?
            </h3>
            <p style={{ color: '#64748b', fontSize: '13px', textAlign: 'center', marginBottom: '20px' }}>
              Cancelling will release your place in line. People behind you will advance automatically.
            </p>

            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                Reason for cancellation:
              </label>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  fontSize: '13px',
                  background: '#ffffff',
                }}
              >
                <option value="Change of plans">Change of plans</option>
                <option value="Waiting time is too long">Waiting time is too long</option>
                <option value="Booked by mistake">Booked by mistake</option>
                <option value="Issue resolved elsewhere">Issue resolved elsewhere</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                disabled={cancelling}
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
                Keep Token
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={cancelling}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#dc2626',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveQueueTracker;
