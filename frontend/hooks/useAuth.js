'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import api from '../lib/api';

export function useAuth() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const login = useCallback(async (email, password) => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      localStorage.setItem('uniflow_token', data.token);
      localStorage.setItem('uniflow_user', JSON.stringify(data.user));
      router.push('/dashboard');
      return data;
    } catch (err) {
      const msg = err.response?.data?.error || 'Login failed. Please try again.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, [router]);

  const logout = useCallback(() => {
    localStorage.removeItem('uniflow_token');
    localStorage.removeItem('uniflow_user');
    router.push('/login');
  }, [router]);

  const getUser = useCallback(() => {
    if (typeof window === 'undefined') return null;
    const stored = localStorage.getItem('uniflow_user');
    return stored ? JSON.parse(stored) : null;
  }, []);

  const getToken = useCallback(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('uniflow_token');
  }, []);

  const isAuthenticated = typeof window !== 'undefined' && !!localStorage.getItem('uniflow_token');

  const hasRole = useCallback((role) => {
    const user = getUser();
    return user?.role === role;
  }, [getUser]);

  return { login, logout, getUser, getToken, isAuthenticated, hasRole, loading, error };
}
