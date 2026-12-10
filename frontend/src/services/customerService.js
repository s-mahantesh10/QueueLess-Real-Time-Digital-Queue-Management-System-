import api from './api';

export const customerService = {
  // Get customer dashboard metrics, active tokens, recent activity
  getDashboard: async () => {
    return await api.get('/customer/dashboard');
  },

  // Service discovery with filters, sorting, geo coordinates, and pagination
  getServiceCentres: async (params = {}) => {
    return await api.get('/service-centres', { params });
  },

  // Get single service centre details with services, counters, reviews, and queue info
  getServiceCentreById: async (id) => {
    return await api.get(`/service-centres/${id}`);
  },

  // Get filter metadata (cities and categories)
  getFilterMeta: async () => {
    return await api.get('/service-centres/meta/filters');
  },

  // Get customer booking history with status filter and pagination
  getBookingHistory: async (params = {}) => {
    return await api.get('/customer/history', { params });
  },

  // Get single token details with QR code
  getTokenDetails: async (id) => {
    return await api.get(`/customer/token/${id}`);
  },

  // Cancel token
  cancelToken: async (id, reason) => {
    return await api.post(`/customer/cancel-token/${id}`, { reason });
  },

  // Customer profile management
  getProfile: async () => {
    return await api.get('/customer/profile');
  },

  updateProfile: async (data) => {
    return await api.put('/customer/profile', data);
  },

  changePassword: async (currentPassword, newPassword) => {
    return await api.put('/customer/change-password', { currentPassword, newPassword });
  },

  uploadAvatar: async (formData) => {
    return await api.post('/customer/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Submit feedback for completed token
  submitFeedback: async (payload) => {
    return await api.post('/feedback', payload);
  },
};
