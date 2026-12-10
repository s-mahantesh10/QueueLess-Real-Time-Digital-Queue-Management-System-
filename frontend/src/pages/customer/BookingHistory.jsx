import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import { customerService } from '../../services/customerService';
import {
  Ticket,
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Star,
  Download,
  Printer,
  ChevronLeft,
  ChevronRight,
  MapPin,
  X,
  Filter,
} from 'lucide-react';

const BookingHistory = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStatus = searchParams.get('status') || 'all';

  const [tokens, setTokens] = useState([]);
  const [selectedStatus, setSelectedStatus] = useState(initialStatus);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);

  // Selected Token Modal
  const [activeModalToken, setActiveModalToken] = useState(null);

  // Rating modal states
  const [ratingValue, setRatingValue] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingSuccess, setRatingSuccess] = useState('');

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const res = await customerService.getBookingHistory({
        status: selectedStatus,
        page,
        limit: 10,
      });

      if (res.success) {
        setTokens(res.data);
        setTotalPages(res.totalPages || 1);
        setTotalCount(res.total || 0);
      }
    } catch (err) {
      console.error('Failed to load booking history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [selectedStatus, page]);

  const handleOpenModal = (tok) => {
    setActiveModalToken(tok);
    setRatingSuccess('');
    setRatingValue(tok.feedback?.rating || 5);
    setFeedbackComment(tok.feedback?.comment || '');
  };

  const handleRatingSubmit = async (e) => {
    e.preventDefault();
    if (!activeModalToken) return;

    try {
      setSubmittingRating(true);
      const res = await customerService.submitFeedback({
        tokenId: activeModalToken._id,
        rating: ratingValue,
        comment: feedbackComment,
      });

      setRatingSuccess('Thank you for rating your service experience!');
      await fetchHistory();
    } catch (err) {
      alert(err.message || 'Failed to submit rating.');
    } finally {
      setSubmittingRating(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'completed':
        return { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0', label: 'Completed' };
      case 'calling':
        return { bg: '#fef3c7', color: '#b45309', border: '#fde68a', label: 'Now Calling' };
      case 'serving':
        return { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe', label: 'In Service' };
      case 'waiting':
        return { bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0', label: 'In Queue' };
      case 'skipped':
        return { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1', label: 'Skipped / Absent' };
      case 'cancelled':
        return { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca', label: 'Cancelled' };
      default:
        return { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1', label: status };
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main style={{ flex: 1, maxWidth: '1100px', margin: '0 auto', width: '100%', padding: '28px 20px' }}>
        {/* Title */}
        <div style={{ marginBottom: '24px' }}>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a' }}>
            My Booking History & Digital Tokens
          </h1>
          <p style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>
            Review past and active tokens, view QR codes, inspect service logs, and rate completed visits.
          </p>
        </div>

        {/* Filter Tabs */}
        <div style={{
          display: 'flex',
          gap: '8px',
          flexWrap: 'wrap',
          background: '#ffffff',
          borderRadius: '12px',
          padding: '8px',
          border: '1px solid #e2e8f0',
          marginBottom: '24px'
        }}>
          {[
            { id: 'all', label: 'All Bookings' },
            { id: 'waiting', label: 'In Queue' },
            { id: 'calling', label: 'Calling / Serving' },
            { id: 'completed', label: 'Completed' },
            { id: 'cancelled', label: 'Cancelled' },
            { id: 'skipped', label: 'Skipped' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setSelectedStatus(tab.id);
                setPage(1);
              }}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                background: selectedStatus === tab.id ? '#2563eb' : 'transparent',
                color: selectedStatus === tab.id ? '#ffffff' : '#64748b',
                border: 'none',
                transition: 'all 0.2s'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Bookings List */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: '#64748b' }}>
            <div className="spinner" style={{ width: '36px', height: '36px', border: '3px solid #e2e8f0', borderTopColor: '#2563eb', borderRadius: '50%', margin: '0 auto 14px' }} />
            <p style={{ fontWeight: 600, fontSize: '15px' }}>Loading your booking history...</p>
          </div>
        ) : tokens.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '28px' }}>
            {tokens.map((token) => {
              const badge = getStatusBadge(token.status);
              return (
                <div
                  key={token._id}
                  style={{
                    background: '#ffffff',
                    borderRadius: '14px',
                    border: '1px solid #e2e8f0',
                    padding: '20px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '16px',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.03)'
                  }}
                >
                  <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                    {/* Token Number Box */}
                    <div style={{
                      background: '#1e293b',
                      color: '#ffffff',
                      borderRadius: '10px',
                      padding: '10px 14px',
                      textAlign: 'center',
                      minWidth: '120px'
                    }}>
                      <span style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'block' }}>
                        Token #
                      </span>
                      <strong style={{ fontSize: '17px', letterSpacing: '0.5px' }}>
                        {token.tokenNumber}
                      </strong>
                    </div>

                    {/* Centre & Service info */}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                          {token.serviceCentre?.name || 'Service Centre'}
                        </h3>
                        <span style={{
                          background: badge.bg,
                          color: badge.color,
                          border: `1px solid ${badge.border}`,
                          padding: '2px 8px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          fontWeight: 700,
                          textTransform: 'uppercase'
                        }}>
                          {badge.label}
                        </span>
                      </div>

                      <p style={{ fontSize: '13px', color: '#475569', marginTop: '3px' }}>
                        Service: <strong>{token.service?.name}</strong> • Counter:{' '}
                        <strong>{token.counter?.counterName || 'Awaiting Assignment'}</strong>
                      </p>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                        <span>
                          📅 Booked: {new Date(token.bookingTime || token.createdAt).toLocaleDateString()} at{' '}
                          {new Date(token.bookingTime || token.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Actions */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {token.status === 'completed' && token.feedback && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#b45309', fontWeight: 700, background: '#fef3c7', padding: '4px 8px', borderRadius: '6px' }}>
                        <Star size={13} fill="#f59e0b" /> Rated {token.feedback.rating}/5
                      </span>
                    )}

                    <button
                      onClick={() => handleOpenModal(token)}
                      style={{
                        padding: '8px 16px',
                        borderRadius: '8px',
                        background: '#eff6ff',
                        color: '#2563eb',
                        border: '1px solid #bfdbfe',
                        fontSize: '13px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <Ticket size={14} /> View Token & QR
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '48px 24px',
            textAlign: 'center',
            color: '#64748b'
          }}>
            <Ticket size={48} color="#94a3b8" style={{ marginBottom: '14px' }} />
            <h3 style={{ fontSize: '17px', fontWeight: 700, color: '#1e293b' }}>
              No Bookings Found
            </h3>
            <p style={{ fontSize: '14px', marginTop: '4px', marginBottom: '18px' }}>
              You don't have any tokens matching the selected status.
            </p>
            <Link
              to="/customer/search"
              style={{
                display: 'inline-block',
                padding: '10px 20px',
                background: '#2563eb',
                color: '#ffffff',
                borderRadius: '8px',
                fontWeight: 600,
                fontSize: '14px',
                textDecoration: 'none'
              }}
            >
              Discover Service Centres & Book
            </Link>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={() => setPage(page - 1)}
              disabled={page <= 1}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                cursor: page <= 1 ? 'not-allowed' : 'pointer',
                opacity: page <= 1 ? 0.5 : 1,
                fontSize: '13px',
                fontWeight: 600
              }}
            >
              Previous
            </button>
            <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage(page + 1)}
              disabled={page >= totalPages}
              style={{
                padding: '8px 14px',
                borderRadius: '8px',
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                cursor: page >= totalPages ? 'not-allowed' : 'pointer',
                opacity: page >= totalPages ? 0.5 : 1,
                fontSize: '13px',
                fontWeight: 600
              }}
            >
              Next
            </button>
          </div>
        )}

        {/* Token Details Modal */}
        {activeModalToken && (
          <div style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            zIndex: 100
          }}>
            <div style={{
              background: '#ffffff',
              borderRadius: '20px',
              maxWidth: '460px',
              width: '100%',
              padding: '30px',
              position: 'relative',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
              maxHeight: '90vh',
              overflowY: 'auto'
            }}>
              {/* Close Button */}
              <button
                onClick={() => setActiveModalToken(null)}
                style={{
                  position: 'absolute',
                  top: '16px',
                  right: '16px',
                  background: '#f1f5f9',
                  border: 'none',
                  borderRadius: '50%',
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#64748b'
                }}
              >
                <X size={18} />
              </button>

              {/* Digital Token Receipt View */}
              <div style={{ textAlign: 'center', borderBottom: '2px dashed #e2e8f0', paddingBottom: '20px', marginBottom: '20px' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1px', color: '#2563eb' }}>
                  QueueLess Digital Token
                </span>
                <h2 style={{ fontSize: '32px', fontWeight: 800, color: '#0f172a', margin: '6px 0' }}>
                  {activeModalToken.tokenNumber}
                </h2>
                <span style={{
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  fontSize: '11px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  ...getStatusBadge(activeModalToken.status)
                }}>
                  {activeModalToken.status}
                </span>

                {/* QR Code */}
                {activeModalToken.qrCodeDataUrl && (
                  <div style={{ marginTop: '16px' }}>
                    <img
                      src={activeModalToken.qrCodeDataUrl}
                      alt="Token QR Code"
                      style={{ width: '160px', height: '160px', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '6px' }}
                    />
                    <div style={{ fontSize: '11px', color: '#64748b', marginTop: '6px' }}>
                      Scan at counter or kiosk scanner
                    </div>
                  </div>
                )}
              </div>

              {/* Token Details Body */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px', marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Service Centre:</span>
                  <strong style={{ color: '#0f172a', textAlign: 'right' }}>
                    {activeModalToken.serviceCentre?.name}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Service:</span>
                  <strong style={{ color: '#0f172a' }}>{activeModalToken.service?.name}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Assigned Counter:</span>
                  <strong style={{ color: '#0f172a' }}>
                    {activeModalToken.counter?.counterName || 'Not Assigned Yet'}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Booking Time:</span>
                  <strong style={{ color: '#0f172a' }}>
                    {new Date(activeModalToken.bookingTime || activeModalToken.createdAt).toLocaleString()}
                  </strong>
                </div>
              </div>

              {/* Rating Section for completed token */}
              {activeModalToken.status === 'completed' && (
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', marginBottom: '20px' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Star size={16} color="#f59e0b" fill="#f59e0b" /> Rate Your Service Visit
                  </h4>

                  {ratingSuccess ? (
                    <div style={{ color: '#047857', fontSize: '13px', fontWeight: 600 }}>
                      {ratingSuccess}
                    </div>
                  ) : (
                    <form onSubmit={handleRatingSubmit}>
                      <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                        {[1, 2, 3, 4, 5].map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setRatingValue(s)}
                            style={{
                              background: 'none',
                              border: 'none',
                              cursor: 'pointer',
                              color: s <= ratingValue ? '#f59e0b' : '#cbd5e1'
                            }}
                          >
                            <Star size={24} fill={s <= ratingValue ? '#f59e0b' : 'none'} />
                          </button>
                        ))}
                      </div>

                      <textarea
                        placeholder="Write your experience or feedback..."
                        value={feedbackComment}
                        onChange={(e) => setFeedbackComment(e.target.value)}
                        style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', marginBottom: '10px' }}
                        rows="2"
                      />

                      <button
                        type="submit"
                        disabled={submittingRating}
                        style={{
                          width: '100%',
                          padding: '8px 14px',
                          borderRadius: '6px',
                          background: '#10b981',
                          color: '#ffffff',
                          fontWeight: 600,
                          fontSize: '12px',
                          cursor: 'pointer'
                        }}
                      >
                        {submittingRating ? 'Submitting...' : 'Submit Rating'}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* Modal Actions */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {['waiting', 'calling', 'serving'].includes(activeModalToken.status) && (
                  <Link
                    to={`/customer/live/${activeModalToken._id}`}
                    style={{
                      width: '100%',
                      padding: '10px',
                      borderRadius: '8px',
                      background: '#2563eb',
                      border: 'none',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '13px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      textDecoration: 'none',
                      boxSizing: 'border-box',
                    }}
                  >
                    ⚡ Open Live Queue Tracker
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => window.print()}
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '8px',
                    background: '#f1f5f9',
                    border: '1px solid #cbd5e1',
                    color: '#334155',
                    fontWeight: 600,
                    fontSize: '13px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    cursor: 'pointer'
                  }}
                >
                  <Printer size={15} /> Print / Save Confirmation
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default BookingHistory;
