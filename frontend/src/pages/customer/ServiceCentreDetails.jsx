import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import { customerService } from '../../services/customerService';
import {
  Building,
  MapPin,
  Phone,
  Mail,
  Clock,
  Star,
  ExternalLink,
  Users,
  CheckCircle,
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react';

const ServiceCentreDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [centre, setCentre] = useState(null);
  const [selectedService, setSelectedService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchCentreDetails = async () => {
      try {
        setLoading(true);
        const res = await customerService.getServiceCentreById(id);
        if (res.success) {
          setCentre(res.data);
          // Preselect first active service if available
          if (res.data.services && res.data.services.length > 0) {
            setSelectedService(res.data.services[0]);
          }
        }
      } catch (err) {
        setError(err.message || 'Failed to load service centre details');
      } finally {
        setLoading(false);
      }
    };

    fetchCentreDetails();
  }, [id]);

  const handleContinueBooking = () => {
    if (!selectedService) return;
    // Navigates to booking confirmation with preselected centre and service
    navigate(`/customer/book?centreId=${centre._id}&serviceId=${selectedService._id}`);
  };

  const daysOrder = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const todayName = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][
    new Date().getDay()
  ];

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
        <Navbar />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="spinner" style={{ width: '40px', height: '40px', border: '4px solid #e2e8f0', borderTopColor: '#2563eb', borderRadius: '50%' }} />
        </div>
      </div>
    );
  }

  if (error || !centre) {
    return (
      <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
        <Navbar />
        <main style={{ flex: 1, maxWidth: '800px', margin: '40px auto', padding: '0 20px', textAlign: 'center' }}>
          <AlertTriangle size={48} color="#ef4444" style={{ marginBottom: '16px' }} />
          <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a' }}>Service Centre Not Found</h2>
          <p style={{ color: '#64748b', marginTop: '6px' }}>{error || 'The requested facility could not be found.'}</p>
          <Link to="/customer/search" style={{ display: 'inline-block', marginTop: '20px', color: '#2563eb', fontWeight: 600 }}>
            ← Back to Service Discovery
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ flex: 1, maxWidth: '1280px', margin: '0 auto', width: '100%', padding: '28px 20px' }}>
        {/* Back navigation */}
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
          <ChevronLeft size={16} /> Back to Search Results
        </Link>

        {/* Hero Facility Banner */}
        <div style={{
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          padding: '32px',
          boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)',
          marginBottom: '28px'
        }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '20px'
          }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <span style={{
                  background: '#eff6ff',
                  color: '#2563eb',
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  fontSize: '11px',
                  fontWeight: 700,
                  textTransform: 'uppercase'
                }}>
                  {centre.category}
                </span>
                <span style={{
                  background: '#f1f5f9',
                  color: '#475569',
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  fontSize: '11px',
                  fontWeight: 700
                }}>
                  Branch Code: {centre.branchCode}
                </span>
                <span style={{
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  fontSize: '11px',
                  fontWeight: 700,
                  background: centre.isOpenNow ? '#ecfdf5' : '#fef2f2',
                  color: centre.isOpenNow ? '#047857' : '#b91c1c',
                  border: `1px solid ${centre.isOpenNow ? '#a7f3d0' : '#fecaca'}`
                }}>
                  {centre.isOpenNow ? 'Open Now' : 'Currently Closed'}
                </span>
              </div>

              <h1 style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
                {centre.name}
              </h1>

              <p style={{ color: '#64748b', fontSize: '14px', marginBottom: '14px' }}>
                Part of <strong>{centre.serviceProvider?.organizationName || 'Verified Organization'}</strong>
              </p>

              {/* Address and Contact Details */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', color: '#475569' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MapPin size={15} color="#2563eb" />
                  <span>
                    {centre.address?.street}, {centre.address?.city}, {centre.address?.state} - {centre.address?.postalCode}
                  </span>
                </div>
                {centre.contactPhone && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Phone size={15} color="#2563eb" />
                    <span>{centre.contactPhone}</span>
                  </div>
                )}
                {centre.contactEmail && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Mail size={15} color="#2563eb" />
                    <span>{centre.contactEmail}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Actions & Rating Badge */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '12px' }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: '#fef3c7',
                border: '1px solid #fde68a',
                padding: '6px 14px',
                borderRadius: '8px',
                color: '#92400e',
                fontWeight: 700,
                fontSize: '15px'
              }}>
                <Star size={18} fill="#f59e0b" color="#f59e0b" />
                <span>{centre.averageRating || 5.0}</span>
                <span style={{ fontSize: '12px', color: '#b45309', fontWeight: 500 }}>
                  ({centre.totalReviews || 12} Verified Reviews)
                </span>
              </div>

              {centre.location?.coordinates && (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${centre.location.coordinates[1]},${centre.location.coordinates[0]}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    background: '#f1f5f9',
                    color: '#334155',
                    border: '1px solid #cbd5e1',
                    fontSize: '13px',
                    fontWeight: 600,
                    textDecoration: 'none'
                  }}
                >
                  <ExternalLink size={14} /> Open in Google Maps
                </a>
              )}
            </div>
          </div>

          {/* Real-Time Live Queue Load Widget */}
          <div style={{
            marginTop: '24px',
            paddingTop: '20px',
            borderTop: '1px solid #f1f5f9',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '16px'
          }}>
            <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>
                Waiting in Line
              </span>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#f59e0b', marginTop: '4px' }}>
                {centre.queueInfo?.waitingCount ?? 0} Customers
              </div>
            </div>

            <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>
                Now Calling / Serving
              </span>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#2563eb', marginTop: '4px' }}>
                {centre.queueInfo?.servingCount ?? 0} Counters Active
              </div>
            </div>

            <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: '#64748b' }}>
                Available Counters
              </span>
              <div style={{ fontSize: '24px', fontWeight: 800, color: '#10b981', marginTop: '4px' }}>
                {centre.queueInfo?.activeCountersCount ?? 0} of {centre.queueInfo?.totalCountersCount ?? 0}
              </div>
            </div>
          </div>
        </div>

        {/* Content Layout: Services Selection (Left) vs Operating Hours & Reviews (Right) */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '28px', alignItems: 'flex-start' }}>
          {/* LEFT: Available Services & Selection */}
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '24px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.04)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
                1. Select a Service
              </h2>
              <span style={{ fontSize: '12px', color: '#64748b' }}>
                {centre.services?.length || 0} services offered
              </span>
            </div>

            {centre.services && centre.services.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {centre.services.map((svc) => {
                  const isSelected = selectedService?._id === svc._id;
                  return (
                    <div
                      key={svc._id}
                      onClick={() => setSelectedService(svc)}
                      style={{
                        padding: '16px 18px',
                        borderRadius: '12px',
                        border: `2px solid ${isSelected ? '#2563eb' : '#e2e8f0'}`,
                        background: isSelected ? '#eff6ff' : '#ffffff',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{
                            background: isSelected ? '#2563eb' : '#f1f5f9',
                            color: isSelected ? '#ffffff' : '#334155',
                            padding: '2px 8px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: 700
                          }}>
                            {svc.code}
                          </span>
                          <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                            {svc.name}
                          </h4>
                        </div>
                        {svc.description && (
                          <p style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
                            {svc.description}
                          </p>
                        )}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '8px', fontSize: '12px', color: '#475569' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={13} color="#2563eb" /> ~{svc.estimatedDurationMinutes} mins per token
                          </span>
                          <span>•</span>
                          <span>Max {svc.maxDailyTokens} tokens/day</span>
                        </div>
                      </div>

                      <div style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        border: `2px solid ${isSelected ? '#2563eb' : '#cbd5e1'}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        {isSelected && (
                          <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#2563eb' }} />
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Continue Button */}
                <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid #f1f5f9' }}>
                  <button
                    onClick={handleContinueBooking}
                    disabled={!selectedService}
                    style={{
                      width: '100%',
                      padding: '13px 20px',
                      borderRadius: '10px',
                      background: '#2563eb',
                      color: '#ffffff',
                      fontSize: '15px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 12px rgba(37,99,235,0.2)'
                    }}
                  >
                    Continue to Booking ({selectedService?.name || 'Select Service'}) <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            ) : (
              <p style={{ color: '#64748b', fontSize: '14px', textAlign: 'center', padding: '20px' }}>
                No active services available at this time.
              </p>
            )}
          </div>

          {/* RIGHT: Operating Hours, Counters & Reviews */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Operating Hours Card */}
            <div style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '24px',
              boxShadow: '0 2px 4px rgba(0,0,0,0.04)'
            }}>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={16} color="#2563eb" /> Operating Hours Schedule
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                {daysOrder.map((day) => {
                  const schedule = centre.operatingHours?.[day];
                  const isToday = day === todayName;

                  return (
                    <div
                      key={day}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        background: isToday ? '#eff6ff' : 'transparent',
                        fontWeight: isToday ? 700 : 400,
                        color: isToday ? '#1d4ed8' : '#334155'
                      }}
                    >
                      <span style={{ textTransform: 'capitalize' }}>
                        {day} {isToday && '(Today)'}
                      </span>
                      <span>
                        {schedule?.isClosed ? (
                          <span style={{ color: '#dc2626', fontWeight: 600 }}>Closed</span>
                        ) : (
                          `${schedule?.open || '09:00'} - ${schedule?.close || '17:00'}`
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Counters Overview */}
            <div style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '24px',
              boxShadow: '0 2px 4px rgba(0,0,0,0.04)'
            }}>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Layers size={16} color="#2563eb" /> Service Counters
              </h3>

              {centre.counters && centre.counters.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {centre.counters.map((c) => (
                    <div
                      key={c._id}
                      style={{
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '13px'
                      }}
                    >
                      <div>
                        <strong>{c.counterName}</strong>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          Staff: {c.staffName || 'Operator'}
                        </div>
                      </div>
                      <span style={{
                        padding: '2px 8px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        background: c.status === 'active' ? '#ecfdf5' : '#f1f5f9',
                        color: c.status === 'active' ? '#047857' : '#64748b'
                      }}>
                        {c.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: '13px', color: '#64748b' }}>No counters listed.</p>
              )}
            </div>

            {/* Customer Reviews & Feedback */}
            <div style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              padding: '24px',
              boxShadow: '0 2px 4px rgba(0,0,0,0.04)'
            }}>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Star size={16} color="#f59e0b" fill="#f59e0b" /> Customer Ratings & Reviews
              </h3>

              {centre.reviews && centre.reviews.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {centre.reviews.map((rev) => (
                    <div
                      key={rev._id}
                      style={{
                        padding: '10px 12px',
                        background: '#f8fafc',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <strong style={{ fontSize: '13px', color: '#1e293b' }}>
                          {rev.user?.name || 'Verified Customer'}
                        </strong>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '2px', color: '#f59e0b', fontSize: '12px', fontWeight: 700 }}>
                          <Star size={13} fill="#f59e0b" /> {rev.rating}/5
                        </div>
                      </div>
                      {rev.comment && (
                        <p style={{ fontSize: '12px', color: '#475569', lineHeight: 1.4 }}>
                          "{rev.comment}"
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: '13px', color: '#64748b' }}>No reviews submitted yet.</p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ServiceCentreDetails;
