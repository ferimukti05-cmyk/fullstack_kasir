import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, clearSession, getStoredUser, getToken, setSession } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(() => Boolean(getToken()));
  const [storeSettings, setStoreSettings] = useState({
    store_name: 'KasirKu Store',
    store_address: 'Jl. Merdeka No. 10, Jakarta',
    store_phone: '0812-3456-7890',
    receipt_footer: 'Terima kasih telah berbelanja!',
    tax_percent: 0,
    currency_symbol: 'Rp',
  });

  const refreshSettings = useCallback(async () => {
    try {
      const res = await api.get('/api/settings');
      if (res?.data) {
        setStoreSettings(res.data);
      }
    } catch {
      // Gunakan default jika gagal memuat pengaturan
    }
  }, []);

  const refreshMe = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await api.get('/api/auth/me');
      if (res?.user) {
        setUser(res.user);
        setSession(token, res.user);
        await refreshSettings();
      } else {
        clearSession();
        setUser(null);
      }
    } catch {
      clearSession();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [refreshSettings]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('kasirku:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('kasirku:unauthorized', handleUnauthorized);
  }, []);

  const login = async (username, password) => {
    const res = await api.post('/api/auth/login', { username, password });
    setSession(res.token, res.user);
    setUser(res.user);
    await refreshSettings();
    return res.user;
  };

  const logout = async () => {
    try {
      await api.post('/api/auth/logout');
    } catch {
      // Ignore network error on logout
    }
    clearSession();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin: user?.role === 'admin',
        storeSettings,
        setStoreSettings,
        refreshSettings,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
