import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/**
 * ProtectedRoute Guard:
 * - Ensures user is logged in
 * - Checks role permissions (allowedRoles)
 * - Restricts unapproved service providers to pending page
 * - Redirects unauthorized attempts to appropriate destinations
 */
const ProtectedRoute = ({
  children,
  allowedRoles = [],
  requireApprovedProvider = false,
}) => {
  const { user, provider, isAuthenticated, loading, getDashboardRoute } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: '#f8fafc',
        fontFamily: 'Inter, system-ui, sans-serif'
      }}>
        <div className="spinner" style={{
          width: '40px',
          height: '40px',
          border: '4px solid #e2e8f0',
          borderTopColor: '#2563eb',
          borderRadius: '50%',
          animation: 'spin 0.8s linear infinite'
        }} />
        <p style={{ marginTop: '16px', color: '#64748b', fontSize: '14px', fontWeight: 500 }}>
          Verifying security session...
        </p>
      </div>
    );
  }

  // 1. Not authenticated -> redirect to login
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 2. Role check -> if user role not allowed, redirect to their own dashboard
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDashboardRoute()} replace />;
  }

  // 3. Provider operational check -> if provider is pending, they cannot access operational pages
  if (
    user.role === 'service_provider' &&
    requireApprovedProvider &&
    provider?.approvalStatus !== 'approved'
  ) {
    return <Navigate to="/provider/pending" replace />;
  }

  return children;
};

export default ProtectedRoute;
