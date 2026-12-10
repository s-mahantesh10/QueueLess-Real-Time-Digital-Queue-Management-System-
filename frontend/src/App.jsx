import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import ProtectedRoute from './routes/ProtectedRoute';

// Styles
import './styles/theme.css';

// Public & Auth Pages
import Home from './pages/Home';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import PublicQueueDisplay from './pages/public/PublicQueueDisplay';

// Customer Pages
import CustomerDashboard from './pages/customer/CustomerDashboard';
import ServiceDiscovery from './pages/customer/ServiceDiscovery';
import ServiceCentreDetails from './pages/customer/ServiceCentreDetails';
import BookingHistory from './pages/customer/BookingHistory';
import CustomerProfile from './pages/customer/CustomerProfile';
import BookToken from './pages/customer/BookToken';
import LiveQueueTracker from './pages/customer/LiveQueueTracker';

// Provider Pages
import ProviderDashboard from './pages/provider/ProviderDashboard';
import PendingApproval from './pages/provider/PendingApproval';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <Routes>
            {/* Public Landing, Display & Authentication */}
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/display/:centreId" element={<PublicQueueDisplay />} />

            {/* Customer Routes (Protected: Customer & Admin) */}
            <Route
              path="/customer/dashboard"
              element={
                <ProtectedRoute allowedRoles={['customer', 'admin']}>
                  <CustomerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/search"
              element={
                <ProtectedRoute allowedRoles={['customer', 'admin']}>
                  <ServiceDiscovery />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/centre/:id"
              element={
                <ProtectedRoute allowedRoles={['customer', 'admin']}>
                  <ServiceCentreDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/book"
              element={
                <ProtectedRoute allowedRoles={['customer', 'admin']}>
                  <BookToken />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/live/:id"
              element={
                <ProtectedRoute allowedRoles={['customer', 'admin']}>
                  <LiveQueueTracker />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/history"
              element={
                <ProtectedRoute allowedRoles={['customer', 'admin']}>
                  <BookingHistory />
                </ProtectedRoute>
              }
            />
            <Route
              path="/customer/profile"
              element={
                <ProtectedRoute allowedRoles={['customer', 'admin']}>
                  <CustomerProfile />
                </ProtectedRoute>
              }
            />

            {/* Provider Routes (Protected: Service Provider only) */}
            {/* 1. Pending view: Accessible to pending service providers */}
            <Route
              path="/provider/pending"
              element={
                <ProtectedRoute allowedRoles={['service_provider']}>
                  <PendingApproval />
                </ProtectedRoute>
              }
            />

            {/* 2. Operational Provider Dashboard: Strictly requires APPROVED status */}
            <Route
              path="/provider/dashboard"
              element={
                <ProtectedRoute
                  allowedRoles={['service_provider']}
                  requireApprovedProvider={true}
                >
                  <ProviderDashboard />
                </ProtectedRoute>
              }
            />

            {/* Admin Routes (Protected: Admin only) */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            {/* Catch-all redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
