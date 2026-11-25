import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, setToken, type Company, type RegisterCompanyInput, type User } from "@/lib/api";

interface AuthState {
  user: User | null;
  company: Company | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterCompanyInput) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
  setCompany: (c: Company) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { user, company } = await api.me();
      setUser(user);
      setCompany(company);
    } catch {
      setToken(null);
      setUser(null);
      setCompany(null);
    }
  }, []);

  useEffect(() => {
    const hasToken = Boolean(localStorage.getItem("spawnr_token"));
    if (!hasToken) {
      setLoading(false);
      return;
    }
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const session = await api.login(email, password);
    setUser(session.user);
    setCompany(session.company);
  }, []);

  const register = useCallback(async (input: RegisterCompanyInput) => {
    const session = await api.registerCompany(input);
    setUser(session.user);
    setCompany(session.company);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    localStorage.removeItem("spawnr_mock_session_v1");
    setUser(null);
    setCompany(null);
  }, []);

  const value = useMemo(
    () => ({ user, company, loading, login, register, logout, refresh, setCompany }),
    [user, company, loading, login, register, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
