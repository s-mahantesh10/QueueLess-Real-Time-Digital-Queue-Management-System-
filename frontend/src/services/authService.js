import api from './api';

export const authService = {
  // Login
  login: async (email, password) => {
    return await api.post('/auth/login', { email, password });
  },

  // Register Customer or Service Provider
  register: async (userData) => {
    return await api.post('/auth/register', userData);
  },

  // Verify email using token link fallback
  verifyEmail: async (token) => {
    return await api.post('/auth/verify-email', { token });
  },

  // Request password reset
  forgotPassword: async (email) => {
    return await api.post('/auth/forgot-password', { email });
  },

  // Reset password using Token
  resetPassword: async (payload) => {
    return await api.post('/auth/reset-password', payload);
  },

  // Get current user profile
  getMe: async () => {
    return await api.get('/auth/me');
  },

  // Update profile
  updateProfile: async (data) => {
    return await api.put('/auth/update-profile', data);
  },

  // Server logout
  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors during logout
    }
  },
};
