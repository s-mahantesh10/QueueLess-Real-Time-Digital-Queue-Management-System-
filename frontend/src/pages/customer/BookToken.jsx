import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import api from '../../services/api';
import { customerService } from '../../services/customerService';
import {
  Ticket,
  Clock,
  Building,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  Calendar,
  Users,
  Printer,
  Sparkles,
} from 'lucide-react';

const BookToken = () => {
  const [searchParams] = useSearchParams();
  const initialCentreId = searchParams.get('centreId') || '';
  const initialServiceId = searchParams.get('serviceId') || '';

  const navigate = useNavigate();

  // Selection states
  const [centreId, setCentreId] = useState(initialCentreId);
  const [serviceId, setServiceId] = useState(initialServiceId);
  const [notes, setNotes] = useState('');

  // Data states
  const [centresList, setCentresList] = useState([]);
  const [centreDetails, setCentreDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Confirmation result state
  const [confirmedToken, setConfirmedToken] = useState(null);

  // Fetch list of available centres on mount
  useEffect(() => {
    const fetchCentres = async () => {
      try {
        setLoading(true);
        const res = await customerService.getServiceCentres({ limit: 50 });
        if (res.success) {
          setCentresList(res.data);
          // If no centre selected yet, pick first
          if (!centreId && res.data.length > 0) {
            setCentreId(res.data[0]._id);
          }
        }
      } catch (err) {
        setError('Failed to load facilities.');
      } finally {
        setLoading(false);
      }
    };

    fetchCentres();
  }, []);

  // Fetch selected centre's full details (services, hours, queue load)
  useEffect(() => {
    if (!centreId) return;

    const fetchDetails = async () => {
      try {
        const res = await customerService.getServiceCentreById(centreId);
        if (res.success) {
          setCentreDetails(res.data);
          // If current selected service is not in this centre's services, pick first
          const svcExists = res.data.services?.find((s) => s._id === serviceId);
          if (!svcExists && res.data.services?.length > 0) {
            setServiceId(res.data.services[0]._id);
          }
        }
      } catch (err) {
        console.error('Error loading centre details:', err);
      }
    };

    fetchDetails();
  }, [centreId]);

  const selectedServiceObj = centreDetails?.services?.find((s) => s._id === serviceId);

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!centreId || !serviceId) {
      setError('Please select both a facility and a service.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post('/customer/book-token', {
        serviceCentreId: centreId,
        serviceId,
        notes,
      });

      if (res.success && res.data) {
        setConfirmedToken(res.data);
      }
    } catch (err) {
      setError(err.message || 'Failed to book token.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ flex: 1, maxWidth: '840px', margin: '0 auto', width: '100%', padding: '28px 20px' }}>
        <Link
          to="/customer/search"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            color: '#64748b',
            fontSize: '13px',
            fontWeight: 600,
            marginBottom: '16px',
            textDecoration: 'none'
          }}
        >
          <ChevronLeft size={16} /> Back to Facility Search
        </Link>

        {confirmedToken ? (
          /* ======================================================== */
          /* TOKEN BOOKING CONFIRMATION SCREEN */
          /* ======================================================== */
          <div style={{
            background: '#ffffff',
            borderRadius: '20px',
            border: '2px solid #2563eb',
            boxShadow: '0 20px 25px -5px rgba(37,99,235,0.1)',
            padding: '36px',
            textAlign: 'center'
          }}>
            <div style={{
              width: '60px',
              height: '60px',
              borderRadius: '50%',
              background: '#ecfdf5',
              color: '#047857',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              border: '2px solid #a7f3d0'
            }}>
              <CheckCircle size={32} />
            </div>

            <span style={{
              background: '#eff6ff',
              color: '#2563eb',
              padding: '4px 12px',
              borderRadius: '9999px',
              fontSize: '12px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.5px'
            }}>
              🎉 Digital Token Confirmed
            </span>

            <h1 style={{ fontSize: '38px', fontWeight: 900, color: '#0f172a', margin: '14px 0 6px', letterSpacing: '1px' }}>
              {confirmedToken.tokenNumber}
            </h1>

            <p style={{ color: '#475569', fontSize: '15px', marginBottom: '24px' }}>
              Your digital queue token has been reserved in real-time.
            </p>

            {/* QR Code Container */}
            {confirmedToken.qrCodeDataUrl && (
              <div style={{
                background: '#f8fafc',
                border: '1.5px dashed #cbd5e1',
                borderRadius: '16px',
                padding: '20px',
                maxWidth: '240px',
                margin: '0 auto 24px'
              }}>
                <img
                  src={confirmedToken.qrCodeDataUrl}
                  alt="QR Code"
                  style={{ width: '180px', height: '180px', borderRadius: '10px' }}
                />
                <span style={{ fontSize: '11px', color: '#64748b', display: 'block', marginTop: '8px' }}>
                  Scan at facility counter kiosk
                </span>
              </div>
            )}

            {/* Queue Metrics Summary */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '12px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
              padding: '16px',
              marginBottom: '28px',
              textAlign: 'left',
              fontSize: '13px'
            }}>
              <div>
                <span style={{ color: '#64748b', fontSize: '11px', textTransform: 'uppercase' }}>Facility</span>
                <strong style={{ display: 'block', color: '#0f172a' }}>
                  {confirmedToken.serviceCentre?.name || centreDetails?.name}
                </strong>
              </div>
              <div>
                <span style={{ color: '#64748b', fontSize: '11px', textTransform: 'uppercase' }}>Service</span>
                <strong style={{ display: 'block', color: '#0f172a' }}>
                  {confirmedToken.service?.name || selectedServiceObj?.name}
                </strong>
              </div>
              <div>
                <span style={{ color: '#64748b', fontSize: '11px', textTransform: 'uppercase' }}>Queue Position</span>
                <strong style={{ display: 'block', color: '#2563eb', fontSize: '16px' }}>
                  #{confirmedToken.queuePosition || 1} in line
                </strong>
              </div>
              <div>
                <span style={{ color: '#64748b', fontSize: '11px', textTransform: 'uppercase' }}>Est. Waiting Time</span>
                <strong style={{ display: 'block', color: '#0f172a', fontSize: '16px' }}>
                  ~{confirmedToken.estimatedWaitMinutes || 0} mins
                </strong>
              </div>
            </div>

            {/* Action buttons */}
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => navigate(`/customer/live/${confirmedToken._id}`)}
                style={{
                  padding: '12px 24px',
                  borderRadius: '10px',
                  background: '#2563eb',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '15px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 12px rgba(37,99,235,0.25)'
                }}
              >
                Track Live Queue Position <ArrowRight size={16} />
              </button>

              <Link
                to="/customer/dashboard"
                style={{
                  padding: '12px 20px',
                  borderRadius: '10px',
                  background: '#f1f5f9',
                  color: '#334155',
                  border: '1px solid #cbd5e1',
                  fontWeight: 600,
                  fontSize: '14px',
                  textDecoration: 'none'
                }}
              >
                Return to Dashboard
              </Link>
            </div>
          </div>
        ) : (
          /* ======================================================== */
          /* TOKEN BOOKING FORM SCREEN */
          /* ======================================================== */
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)',
            padding: '32px'
          }}>
            <div style={{ marginBottom: '24px' }}>
              <span style={{
                background: '#eff6ff',
                color: '#2563eb',
                padding: '4px 12px',
                borderRadius: '9999px',
                fontSize: '12px',
                fontWeight: 700,
                textTransform: 'uppercase'
              }}>
                Instant Digital Reservation
              </span>
              <h1 style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a', marginTop: '8px' }}>
                Book Digital Token
              </h1>
              <p style={{ color: '#64748b', fontSize: '14px' }}>
                Reserve your queue spot online and get notified in real-time when your turn approaches.
              </p>
            </div>

            {error && (
              <div style={{
                background: '#fef2f2',
                color: '#991b1b',
                border: '1px solid #fecaca',
                padding: '12px 16px',
                borderRadius: '10px',
                fontSize: '14px',
                marginBottom: '20px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                <div>{error}</div>
              </div>
            )}

            <form onSubmit={handleBookingSubmit}>
              {/* Facility Select */}
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                  1. Select Service Facility / Centre
                </label>
                <select
                  value={centreId}
                  onChange={(e) => setCentreId(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '10px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '14px',
                    background: '#ffffff',
                    outline: 'none',
                    cursor: 'pointer'
                  }}
                  required
                >
                  {centresList.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} ({c.address?.city} • {c.category})
                    </option>
                  ))}
                </select>
              </div>

              {/* Service Select */}
              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                  2. Select Desired Service
                </label>
                {centreDetails?.services && centreDetails.services.length > 0 ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
                    {centreDetails.services.map((svc) => {
                      const isSelected = serviceId === svc._id;
                      return (
                        <div
                          key={svc._id}
                          onClick={() => setServiceId(svc._id)}
                          style={{
                            padding: '12px 14px',
                            borderRadius: '10px',
                            border: `2px solid ${isSelected ? '#2563eb' : '#e2e8f0'}`,
                            background: isSelected ? '#eff6ff' : '#ffffff',
                            cursor: 'pointer',
                            transition: 'all 0.2s'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <strong style={{ fontSize: '14px', color: '#0f172a' }}>{svc.name}</strong>
                            <span style={{ fontSize: '11px', fontWeight: 700, color: '#2563eb' }}>{svc.code}</span>
                          </div>
                          <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginTop: '4px' }}>
                            ⏱️ ~{svc.estimatedDurationMinutes} mins • Max {svc.maxDailyTokens}/day
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ color: '#64748b', fontSize: '13px' }}>
                    Loading services for this facility...
                  </p>
                )}
              </div>

              {/* Real-Time Queue Load Preview Card */}
              {selectedServiceObj && centreDetails?.queueInfo && (
                <div style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '18px',
                  marginBottom: '24px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '14px'
                }}>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                      Live Queue Preview for {selectedServiceObj.name}
                    </span>
                    <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
                      {centreDetails.queueInfo.waitingCount} customers currently waiting
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                      Approximate Wait
                    </span>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: '#2563eb' }}>
                      ~{Math.ceil((centreDetails.queueInfo.waitingCount * selectedServiceObj.estimatedDurationMinutes) / Math.max(centreDetails.queueInfo.activeCountersCount, 1))} mins
                    </div>
                  </div>
                </div>
              )}

              {/* Optional Notes */}
              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  Special Assistance / Notes (Optional)
                </label>
                <textarea
                  rows="2"
                  placeholder="e.g. Senior citizen assistance, wheelchair accessible counter..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '13px',
                    outline: 'none'
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !serviceId}
                style={{
                  width: '100%',
                  padding: '13px 20px',
                  borderRadius: '10px',
                  background: '#2563eb',
                  color: '#ffffff',
                  fontSize: '15px',
                  fontWeight: 700,
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 12px rgba(37,99,235,0.2)'
                }}
              >
                {submitting ? (
                  <>
                    <div className="spinner" style={{ width: '16px', height: '16px', border: '2px solid rgba(255,255,255,0.4)', borderTopColor: '#fff', borderRadius: '50%' }} />
                    Generating Concurrency-Safe Token...
                  </>
                ) : (
                  <>
                    <Ticket size={18} /> Confirm & Generate Token
                  </>
                )}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
};

export default BookToken;
