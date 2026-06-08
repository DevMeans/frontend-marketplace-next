'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  getMarketplaceAuthMe,
  loginMarketplaceCustomer,
  registerMarketplaceCustomer,
  updateMarketplaceAuthProfile,
} from './marketplace-api';
import type { MarketplaceAuthResponse, MarketplaceAuthUser } from './types';

const TOKEN_KEY = 'marketplace_customer_token';
const USER_KEY = 'marketplace_customer_user';

type MarketplaceAuthContextValue = {
  hydrated: boolean;
  loading: boolean;
  token: string | null;
  user: MarketplaceAuthUser | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<MarketplaceAuthResponse>;
  register: (payload: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    address?: string;
    password: string;
  }) => Promise<MarketplaceAuthResponse>;
  refreshMe: () => Promise<MarketplaceAuthUser | null>;
  updateProfile: (payload: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    address?: string | null;
  }) => Promise<MarketplaceAuthUser>;
  logout: () => void;
};

const MarketplaceAuthContext = createContext<MarketplaceAuthContextValue | null>(null);

function decodeTokenPayload(token: string): { exp?: number } | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) {
      return null;
    }
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = atob(normalized);
    return JSON.parse(decoded) as { exp?: number };
  } catch {
    return null;
  }
}

function isTokenExpired(token: string): boolean {
  const payload = decodeTokenPayload(token);
  if (!payload?.exp) {
    return true;
  }
  return Date.now() >= payload.exp * 1000;
}

function loadSessionFromStorage(): { token: string | null; user: MarketplaceAuthUser | null } {
  try {
    const token = window.localStorage.getItem(TOKEN_KEY);
    const rawUser = window.localStorage.getItem(USER_KEY);

    if (!token || !rawUser || isTokenExpired(token)) {
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(USER_KEY);
      return { token: null, user: null };
    }

    const parsedUser = JSON.parse(rawUser) as MarketplaceAuthUser;
    if (!parsedUser?.id || !parsedUser?.email) {
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem(USER_KEY);
      return { token: null, user: null };
    }

    return { token, user: parsedUser };
  } catch {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
    return { token: null, user: null };
  }
}

function persistSession(token: string, user: MarketplaceAuthUser): void {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearStoredSession(): void {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

export function MarketplaceAuthProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<MarketplaceAuthUser | null>(null);

  const isAuthenticated = Boolean(token && user && !isTokenExpired(token));

  const applySession = useCallback((sessionToken: string, sessionUser: MarketplaceAuthUser) => {
    persistSession(sessionToken, sessionUser);
    setToken(sessionToken);
    setUser(sessionUser);
  }, []);

  const logout = useCallback(() => {
    clearStoredSession();
    setToken(null);
    setUser(null);
  }, []);

  const refreshMe = useCallback(async (): Promise<MarketplaceAuthUser | null> => {
    if (!token || isTokenExpired(token)) {
      logout();
      return null;
    }

    setLoading(true);
    try {
      const me = await getMarketplaceAuthMe(token);
      setUser(me);
      window.localStorage.setItem(USER_KEY, JSON.stringify(me));
      return me;
    } catch {
      logout();
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout, token]);

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true);
    try {
      const response = await loginMarketplaceCustomer(email, password);
      applySession(response.token, response.user);
      return response;
    } finally {
      setLoading(false);
    }
  }, [applySession]);

  const register = useCallback(async (payload: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    address?: string;
    password: string;
  }) => {
    setLoading(true);
    try {
      const response = await registerMarketplaceCustomer(payload);
      applySession(response.token, response.user);
      return response;
    } finally {
      setLoading(false);
    }
  }, [applySession]);

  const updateProfile = useCallback(async (payload: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    address?: string | null;
  }) => {
    if (!token || isTokenExpired(token)) {
      logout();
      throw new Error('Sesion expirada. Inicia sesion nuevamente.');
    }

    setLoading(true);
    try {
      const updatedUser = await updateMarketplaceAuthProfile(token, payload);
      setUser(updatedUser);
      window.localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
      return updatedUser;
    } finally {
      setLoading(false);
    }
  }, [logout, token]);

  useEffect(() => {
    const session = loadSessionFromStorage();
    setToken(session.token);
    setUser(session.user);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    if (!token) {
      return;
    }

    if (isTokenExpired(token)) {
      logout();
      return;
    }

    if (!user) {
      void refreshMe();
    }
  }, [hydrated, logout, refreshMe, token, user]);

  const contextValue = useMemo<MarketplaceAuthContextValue>(() => ({
    hydrated,
    loading,
    token,
    user,
    isAuthenticated,
    login,
    register,
    refreshMe,
    updateProfile,
    logout,
  }), [
    hydrated,
    loading,
    token,
    user,
    isAuthenticated,
    login,
    register,
    refreshMe,
    updateProfile,
    logout,
  ]);

  return (
    <MarketplaceAuthContext.Provider value={contextValue}>
      {children}
    </MarketplaceAuthContext.Provider>
  );
}

export function useMarketplaceAuth() {
  const context = useContext(MarketplaceAuthContext);
  if (!context) {
    throw new Error('useMarketplaceAuth debe usarse dentro de MarketplaceAuthProvider');
  }
  return context;
}
