import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler, tokenStore } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) { setReady(true); return; }
    api.get('/auth/me')
      .then(({ data }) => setUser(data))
      .catch(logout)
      .finally(() => setReady(true));
  }, [logout]);

  const startSession = useCallback(({ token, user: account }) => {
    tokenStore.set(token);
    setUser(account);
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    startSession(data);
    return data.user;
  }, [startSession]);

  const value = useMemo(() => ({
    user,
    ready,
    isAdmin: user?.role === 'admin',
    login,
    logout,
    startSession,
    setUser,
  }), [user, ready, login, logout, startSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
