import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import axios from 'axios';
import {
  Monitor,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  Clock,
  Users,
  Radio,
  Building,
  CheckCircle,
} from 'lucide-react';

const PublicQueueDisplay = () => {
  const { centreId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isConnected, setIsConnected] = useState(false);
  const [lastCalledFlash, setLastCalledFlash] = useState(null);
  const containerRef = useRef(null);

  // Play audio chime for waiting room
  const playCallingChime = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
      osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.15); // E5
      osc.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.3); // G5
      osc.frequency.setValueAtTime(1046.5, audioCtx.currentTime + 0.45); // C6
      gain.gain.setValueAtTime(0.4, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.9);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.9);
    } catch {
      // Audio autoplay restriction fallback
    }
  };

  const fetchDisplayData = async () => {
    try {
      const res = await axios.get(`/api/queue/display/${centreId}`);
      if (res.data.success) {
        setData(res.data.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load queue display.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDisplayData();
  }, [centreId]);

  // Connect guest socket to centre room for real-time TV updates
  useEffect(() => {
    if (!centreId) return;

    const socket = io(window.location.origin, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 15,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => {
      setIsConnected(true);
      socket.emit('join_service_centre', centreId);
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    // Listen for queue updates
    socket.on('queue_updated', () => {
      fetchDisplayData();
    });

    // Listen for token calling / status change
    socket.on('token_status_changed', (evt) => {
      if (evt.status === 'calling') {
        setLastCalledFlash(evt.tokenNumber);
        playCallingChime();
        setTimeout(() => setLastCalledFlash(null), 8000);
      }
      fetchDisplayData();
    });

    // Listen for counter changes
    socket.on('counter_updated', () => {
      fetchDisplayData();
    });

    return () => {
      socket.disconnect();
    };
  }, [centreId, soundEnabled]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#090d16',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: '50px',
              height: '50px',
              border: '4px solid #1e293b',
              borderTopColor: '#3b82f6',
              borderRadius: '50%',
              animation: 'spin 0.8s linear infinite',
              margin: '0 auto 20px',
            }}
          />
          <h2 style={{ fontSize: '22px', fontWeight: 700 }}>Initializing Public Queue Display...</h2>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#090d16',
          color: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div style={{ textAlign: 'center', maxWidth: '500px' }}>
          <h2 style={{ fontSize: '24px', fontWeight: 800, color: '#f87171', marginBottom: '12px' }}>
            Display Not Available
          </h2>
          <p style={{ color: '#94a3b8', fontSize: '15px' }}>{error}</p>
        </div>
      </div>
    );
  }

  const { centre, counters, servingTokens, nextWaitingTokens } = data;

  return (
    <div
      ref={containerRef}
      style={{
        minHeight: '100vh',
        background: '#0a0f1d',
        color: '#f8fafc',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        display: 'flex',
        flexDirection: 'column',
        padding: '24px 32px',
        boxSizing: 'border-box',
      }}
    >
      {/* Header Bar */}
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '2px solid #1e293b',
          paddingBottom: '20px',
          marginBottom: '28px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '54px',
              height: '54px',
              background: '#2563eb',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 20px rgba(37, 99, 235, 0.5)',
            }}
          >
            <Building size={28} color="#ffffff" />
          </div>
          <div>
            <h1 style={{ fontSize: '28px', fontWeight: 900, margin: 0, letterSpacing: '0.5px' }}>
              {centre?.name || 'QueueLess Waiting Hall'}
            </h1>
            <p style={{ color: '#94a3b8', fontSize: '14px', margin: '4px 0 0' }}>
              Digital Token Queue System • Live Status Display
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {/* Socket Indicator */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: isConnected ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              color: isConnected ? '#34d399' : '#f87171',
              border: `1px solid ${isConnected ? '#059669' : '#b91c1c'}`,
              padding: '6px 14px',
              borderRadius: '20px',
              fontSize: '13px',
              fontWeight: 700,
            }}
          >
            <Radio size={15} />
            <span>{isConnected ? 'LIVE SYNC' : 'OFFLINE'}</span>
          </div>

          {/* Sound Toggle */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            style={{
              background: '#1e293b',
              border: '1px solid #334155',
              color: soundEnabled ? '#38bdf8' : '#64748b',
              padding: '10px',
              borderRadius: '10px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>

          {/* Fullscreen Button */}
          <button
            onClick={toggleFullscreen}
            style={{
              background: '#1e293b',
              border: '1px solid #334155',
              color: '#ffffff',
              padding: '10px',
              borderRadius: '10px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isFullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
          </button>
        </div>
      </header>

      {/* Main Waiting Room Grid */}
      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: '1.2fr 0.8fr',
          gap: '32px',
        }}
      >
        {/* Left Column: Now Serving Counter Displays */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '16px',
            }}
          >
            <div
              style={{
                width: '12px',
                height: '12px',
                borderRadius: '50%',
                background: '#22c55e',
                boxShadow: '0 0 10px #22c55e',
              }}
            />
            <h2 style={{ fontSize: '20px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '1px', color: '#cbd5e1', margin: 0 }}>
              Now Serving At Counters
            </h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '18px',
            }}
          >
            {counters && counters.length > 0 ? (
              counters.map((c) => {
                const assignedToken = servingTokens.find(
                  (t) => t.counter && t.counter._id === c._id
                );
                const isFlash = lastCalledFlash && assignedToken?.tokenNumber === lastCalledFlash;

                return (
                  <div
                    key={c._id}
                    style={{
                      background: isFlash
                        ? 'linear-gradient(135deg, #1e3a8a, #1e40af)'
                        : 'linear-gradient(135deg, #111827, #1f2937)',
                      border: isFlash ? '3px solid #60a5fa' : '2px solid #374151',
                      borderRadius: '18px',
                      padding: '24px',
                      boxShadow: isFlash
                        ? '0 0 30px rgba(96, 165, 250, 0.6)'
                        : '0 10px 15px -3px rgba(0, 0, 0, 0.4)',
                      transition: 'all 0.3s ease',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      minHeight: '220px',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: '14px',
                        }}
                      >
                        <span
                          style={{
                            background: '#2563eb',
                            color: '#ffffff',
                            fontWeight: 900,
                            fontSize: '14px',
                            padding: '4px 12px',
                            borderRadius: '8px',
                            letterSpacing: '1px',
                          }}
                        >
                          COUNTER {c.counterNumber}
                        </span>
                        <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                          {c.counterName}
                        </span>
                      </div>

                      <div style={{ textAlign: 'center', padding: '16px 0' }}>
                        {assignedToken ? (
                          <>
                            <div
                              style={{
                                fontSize: '46px',
                                fontWeight: 900,
                                color: '#38bdf8',
                                letterSpacing: '2px',
                                lineHeight: '1',
                                textShadow: '0 0 20px rgba(56, 189, 248, 0.4)',
                              }}
                            >
                              {assignedToken.tokenNumber}
                            </div>
                            <span
                              style={{
                                display: 'inline-block',
                                marginTop: '10px',
                                fontSize: '13px',
                                fontWeight: 700,
                                color:
                                  assignedToken.status === 'calling'
                                    ? '#fbbf24'
                                    : '#34d399',
                                background: 'rgba(255, 255, 255, 0.05)',
                                padding: '4px 10px',
                                borderRadius: '6px',
                                textTransform: 'uppercase',
                              }}
                            >
                              {assignedToken.status === 'calling'
                                ? '⚡ CALLING NOW'
                                : 'IN SERVICE'}
                            </span>
                          </>
                        ) : (
                          <div style={{ color: '#64748b', fontSize: '20px', fontWeight: 600 }}>
                            Ready for Next
                          </div>
                        )}
                      </div>
                    </div>

                    <div
                      style={{
                        borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                        paddingTop: '12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '12px',
                        color: '#94a3b8',
                      }}
                    >
                      <span>Officer: {c.staffName || 'Staff'}</span>
                      <span>{assignedToken?.service?.name || 'General Queue'}</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div
                style={{
                  gridColumn: '1 / -1',
                  background: '#111827',
                  borderRadius: '16px',
                  padding: '40px',
                  textAlign: 'center',
                  color: '#64748b',
                }}
              >
                No active counters currently open.
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Upcoming Queue / Next in Line */}
        <div
          style={{
            background: '#111827',
            border: '2px solid #1f2937',
            borderRadius: '20px',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid #1f2937',
              paddingBottom: '14px',
              marginBottom: '16px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={18} color="#60a5fa" />
              <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>
                Next Waiting In Line
              </h3>
            </div>
            <span style={{ fontSize: '13px', color: '#94a3b8' }}>
              {nextWaitingTokens.length} waiting
            </span>
          </div>

          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            {nextWaitingTokens && nextWaitingTokens.length > 0 ? (
              nextWaitingTokens.map((t, idx) => (
                <div
                  key={t._id}
                  style={{
                    background: '#1e293b',
                    borderRadius: '12px',
                    padding: '14px 18px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    border: idx === 0 ? '1.5px solid #3b82f6' : '1px solid #334155',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <span
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        background: idx === 0 ? '#2563eb' : '#334155',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '13px',
                        fontWeight: 800,
                      }}
                    >
                      #{idx + 1}
                    </span>
                    <div>
                      <strong style={{ fontSize: '18px', fontWeight: 900, color: '#f8fafc' }}>
                        {t.tokenNumber}
                      </strong>
                      <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                        {t.service?.name || 'Service'}
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#94a3b8', fontSize: '13px' }}>
                      <Clock size={13} />
                      <span>~{t.estimatedWaitMinutes || 0}m</span>
                    </div>
                    {idx === 0 && (
                      <span style={{ fontSize: '11px', color: '#60a5fa', fontWeight: 700 }}>
                        UP NEXT
                      </span>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div
                style={{
                  padding: '40px 20px',
                  textAlign: 'center',
                  color: '#64748b',
                }}
              >
                No customers currently waiting in line.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer ticker */}
      <footer
        style={{
          borderTop: '1px solid #1e293b',
          paddingTop: '16px',
          marginTop: '24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          color: '#64748b',
          fontSize: '13px',
        }}
      >
        <span>QueueLess Real-Time Queue Management System</span>
        <span>Please have your digital QR code or SMS token confirmation ready when called.</span>
      </footer>
    </div>
  );
};

export default PublicQueueDisplay;
