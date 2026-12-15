import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ApiError, apiClient } from "../api/client";
import type { UserProfile } from "../types/erp";
import { useLanguage } from "./LanguageContext";

const TOKEN_STORAGE_KEY = "qt_erp_access_token";

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  isLoading: boolean;
  hydrationError: string | null;
  retryHydration: () => void;
  login: (username: string, password: string) => Promise<void>;
  register: (payload: {
    username: string;
    full_name: string;
    email: string | null;
    password: string;
    preferred_language: "en" | "mr";
  }) => Promise<void>;
  logout: () => Promise<void>;
  switchUserLanguage: (lang: "en" | "mr") => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    sessionStorage.getItem(TOKEN_STORAGE_KEY),
  );
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    Boolean(sessionStorage.getItem(TOKEN_STORAGE_KEY)),
  );
  const [hydrationError, setHydrationError] = useState<string | null>(null);
  const [hydrationAttempt, setHydrationAttempt] = useState(0);
  const { setLanguage } = useLanguage();

  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      setHydrationError(null);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setHydrationError(null);

    apiClient
      .getMe(token)
      .then((profile) => {
        if (cancelled) return;
        setUser(profile);
        if (profile.preferred_language === "mr" || profile.preferred_language === "en") {
          setLanguage(profile.preferred_language);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        // Clear credentials only on explicit 401 Unauthorized; preserve token on transient network/5xx errors
        if (err instanceof ApiError && err.status === 401) {
          sessionStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken(null);
          setUser(null);
          setHydrationError(null);
        } else {
          setHydrationError(
            err instanceof Error ? err.message : "Backend unavailable during session restore",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, hydrationAttempt, setLanguage]);

  const retryHydration = useCallback(() => {
    setHydrationAttempt((n) => n + 1);
  }, []);

  const login = useCallback(
    async (username: string, password: string) => {
      const response = await apiClient.login(username, password);
      sessionStorage.setItem(TOKEN_STORAGE_KEY, response.access_token);
      setToken(response.access_token);
      setUser(response.user);
      setHydrationError(null);
      if (
        response.user.preferred_language === "mr" ||
        response.user.preferred_language === "en"
      ) {
        setLanguage(response.user.preferred_language);
      }
    },
    [setLanguage],
  );

  const register = useCallback(
    async (payload: {
      username: string;
      full_name: string;
      email: string | null;
      password: string;
      preferred_language: "en" | "mr";
    }) => {
      const response = await apiClient.register(payload);
      sessionStorage.setItem(TOKEN_STORAGE_KEY, response.access_token);
      setToken(response.access_token);
      setUser(response.user);
      setHydrationError(null);
      if (
        response.user.preferred_language === "mr" ||
        response.user.preferred_language === "en"
      ) {
        setLanguage(response.user.preferred_language);
      }
    },
    [setLanguage],
  );

  const logout = useCallback(async () => {
    if (token) {
      try {
        await apiClient.logout(token);
      } catch {
        // Proceed with local sign-out even if server is unreachable
      }
    }
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setHydrationError(null);
  }, [token]);

  const switchUserLanguage = useCallback(
    async (lang: "en" | "mr") => {
      setLanguage(lang);
      if (token) {
        try {
          const updated = await apiClient.updateLanguage(token, lang);
          setUser(updated);
        } catch {
          // Local language still updated; backend sync will retry on next action
        }
      }
    },
    [setLanguage, token],
  );

  const value = useMemo(
    () => ({
      user,
      token,
      isLoading,
      hydrationError,
      retryHydration,
      login,
      register,
      logout,
      switchUserLanguage,
    }),
    [
      user,
      token,
      isLoading,
      hydrationError,
      retryHydration,
      login,
      register,
      logout,
      switchUserLanguage,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
