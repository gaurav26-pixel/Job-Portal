import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const RAW_API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000')
  .trim()
  .replace(/\/+$/, '');

export const API_BASE = RAW_API_URL.endsWith('/api') ? RAW_API_URL : `${RAW_API_URL}/api`;

const TOKEN_KEY = 'jp_token';
const USER_KEY = 'jp_user';

const readStoredUser = () => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const AppContext = createContext();

export const AppContextProvider = ({ children }) => {
  const [searchFilter, setSearchFilter] = useState({ title: '', location: '' });
  const [isSearched, setIsSearched] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(false);

  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || null);
  const [user, setUser] = useState(readStoredUser);
  const [authLoading, setAuthLoading] = useState(false);

  const [showRecruiterLogin, setShowRecruiterLogin] = useState(false);
  const [authModalRole, setAuthModalRole] = useState('candidate');

  const fetchJobs = useCallback(async () => {
    setJobsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/opportunities`);
      const data = await res.json();
      if (res.ok && Array.isArray(data)) {
        setJobs(data);
      }
    } catch (err) {
      console.error('Failed to fetch jobs:', err);
    } finally {
      setJobsLoading(false);
    }
  }, []);

  const persistSession = useCallback((nextToken, nextUser) => {
    setToken(nextToken);
    setUser(nextUser);
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }, []);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  useEffect(() => {
    const savedToken = localStorage.getItem(TOKEN_KEY);
    if (!savedToken) return;

    let cancelled = false;
    const verifySession = async () => {
      setAuthLoading(true);
      try {
        const res = await fetch(`${API_BASE}/auth/me`, {
          headers: { Authorization: `Bearer ${savedToken}` },
        });
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json();
          if (data?.user) {
            setUser(data.user);
            localStorage.setItem(USER_KEY, JSON.stringify(data.user));
          }
        } else if (res.status === 401 || res.status === 403) {
          logout();
        }
      } catch (err) {
        console.error('Session check failed:', err);
      } finally {
        if (!cancelled) setAuthLoading(false);
      }
    };

    verifySession();
    return () => {
      cancelled = true;
    };
  }, [logout]);

  const login = async ({ email, password }) => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || 'Login failed.');
    }
    persistSession(data.token, data.user);
    return data.user;
  };

  const register = async ({ name, email, password, role, companyName }) => {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password, role, companyName }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || 'Registration failed.');
    }
    persistSession(data.token, data.user);
    return data.user;
  };

  const openAuthModal = useCallback((role = 'candidate') => {
    setAuthModalRole(role === 'recruiter' ? 'recruiter' : 'candidate');
    setShowRecruiterLogin(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setShowRecruiterLogin(false);
  }, []);

  const value = {
    API_BASE,
    searchFilter,
    setSearchFilter,
    isSearched,
    setIsSearched,
    jobs,
    setJobs,
    jobsLoading,
    fetchJobs,
    token,
    user,
    authLoading,
    login,
    register,
    logout,
    showRecruiterLogin,
    setShowRecruiterLogin,
    authModalRole,
    setAuthModalRole,
    openAuthModal,
    closeAuthModal,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => useContext(AppContext);
export default AppContextProvider;