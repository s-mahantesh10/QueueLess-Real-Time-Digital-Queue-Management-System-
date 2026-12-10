import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('queueless_token'));
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('queueless_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [provider, setProvider] = useState(() => {
    try {
      const saved = localStorage.getItem('queueless_provider');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  // Sync current user from server on load if token exists
  const refreshUser = useCallback(async () => {
    const savedToken = localStorage.getItem('queueless_token');
    if (!savedToken) {
      setLoading(false);
      return;
    }

    try {
      const res = await authService.getMe();
      if (res.success && res.user) {
        setUser(res.user);
        localStorage.setItem('queueless_user', JSON.stringify(res.user));
        if (res.provider) {
          setProvider(res.provider);
          localStorage.setItem('queueless_provider', JSON.stringify(res.provider));
        }
      }
    } catch (err) {
      console.warn('Session expired or invalid, logging out:', err.message);
      logout();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();

    // Listen for automatic logout events triggered by 401 responses
    const handleAuthLogout = () => {
      setToken(null);
      setUser(null);
      setProvider(null);
    };
    window.addEventListener('auth_logout', handleAuthLogout);
    return () => window.removeEventListener('auth_logout', handleAuthLogout);
  }, [refreshUser]);

  // Login handler
  const login = async (email, password) => {
    const res = await authService.login(email, password);
    if (res.success && res.token) {
      localStorage.setItem('queueless_token', res.token);
      localStorage.setItem('queueless_user', JSON.stringify(res.user));
      setToken(res.token);
      setUser(res.user);

      if (res.provider) {
        localStorage.setItem('queueless_provider', JSON.stringify(res.provider));
        setProvider(res.provider);
      } else {
        localStorage.removeItem('queueless_provider');
        setProvider(null);
      }
      return res;
    }
    throw new Error(res.message || 'Login failed');
  };

  // Register handler
  const register = async (userData) => {
    const res = await authService.register(userData);
    if (res.success && res.token) {
      localStorage.setItem('queueless_token', res.token);
      localStorage.setItem('queueless_user', JSON.stringify(res.user));
      setToken(res.token);
      setUser(res.user);

      if (res.provider) {
        localStorage.setItem('queueless_provider', JSON.stringify(res.provider));
        setProvider(res.provider);
      }
      return res;
    }
    throw new Error(res.message || 'Registration failed');
  };

  // Logout handler
  const logout = async () => {
    try {
      await authService.logout();
    } catch {
      // Ignore network errors
    } finally {
      localStorage.removeItem('queueless_token');
      localStorage.removeItem('queueless_user');
      localStorage.removeItem('queueless_provider');
      setToken(null);
      setUser(null);
      setProvider(null);
    }
  };

  // Helper to determine the target dashboard based on user role and approval status
  const getDashboardRoute = (customUser = user, customProvider = provider) => {
    if (!customUser) return '/login';
    if (customUser.role === 'admin') return '/admin/dashboard';
    if (customUser.role === 'service_provider') {
      if (customProvider && customProvider.approvalStatus === 'approved') {
        return '/provider/dashboard';
      }
      return '/provider/pending';
    }
    return '/customer/dashboard';
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        provider,
        loading,
        isAuthenticated: !!token && !!user,
        login,
        register,
        logout,
        refreshUser,
        getDashboardRoute,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
