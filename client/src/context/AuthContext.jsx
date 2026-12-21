import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiClient,
  extractApiError,
  getStoredToken,
  setStoredToken,
} from '../api/client.js';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      const savedToken = getStoredToken();
      if (!savedToken) {
        if (active) setLoading(false);
        return;
      }

      try {
        const { data } = await apiClient.get('/auth/me');
        if (active) {
          setUser(data.user);
          setToken(savedToken);
        }
      } catch {
        setStoredToken(null);
        if (active) {
          setUser(null);
          setToken(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async ({ email, password }) => {
    try {
      const { data } = await apiClient.post('/auth/login', { email, password });
      setStoredToken(data.token);
      setToken(data.token);
      setUser(data.user);
      return { ok: true, user: data.user };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Login failed') };
    }
  }, []);

  const signup = useCallback(async ({ name, email, password }) => {
    try {
      const { data } = await apiClient.post('/auth/signup', {
        name,
        email,
        password,
      });
      setStoredToken(data.token);
      setToken(data.token);
      setUser(data.user);
      return { ok: true, user: data.user };
    } catch (err) {
      return { ok: false, error: extractApiError(err, 'Signup failed') };
    }
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
};
