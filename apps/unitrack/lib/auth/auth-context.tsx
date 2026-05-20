"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@/lib/db/types";
import { getPasswordHash, getUserById, getUserByEmail } from "@/lib/db/users";
import { verifyPassword } from "./crypto";

const SESSION_KEY = "unitrack.session.userId";

export type LoginResult =
  | { ok: true; user: User }
  | { ok: false; reason: "invalid" | "inactive" | "needs-setup" };

interface AuthContextValue {
  user: User | null;
  /** True until the persisted session has been resolved on startup. */
  loading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  logout: () => void;
  /** Re-read the current user from the database (after a role/flag change). */
  refresh: () => Promise<void>;
  /** Establish a session directly — used after first-time password setup. */
  establishSession: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore a persisted session on startup.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = localStorage.getItem(SESSION_KEY);
        if (stored) {
          const found = await getUserById(Number(stored));
          if (!cancelled && found && found.isActive) {
            setUser(found);
          } else if (!cancelled) {
            localStorage.removeItem(SESSION_KEY);
          }
        }
      } catch {
        // Database unavailable (e.g. running outside Tauri) — stay logged out.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const establishSession = useCallback((next: User) => {
    localStorage.setItem(SESSION_KEY, String(next.id));
    setUser(next);
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<LoginResult> => {
      const found = await getUserByEmail(email.trim());
      if (!found) return { ok: false, reason: "invalid" };
      if (!found.isActive) return { ok: false, reason: "inactive" };
      if (!found.hasPassword) return { ok: false, reason: "needs-setup" };

      const hash = await getPasswordHash(found.id);
      if (!hash || !(await verifyPassword(password, hash))) {
        return { ok: false, reason: "invalid" };
      }
      establishSession(found);
      return { ok: true, user: found };
    },
    [establishSession],
  );

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, []);

  const refresh = useCallback(async () => {
    if (!user) return;
    const fresh = await getUserById(user.id);
    if (fresh && fresh.isActive) {
      setUser(fresh);
    } else {
      logout();
    }
  }, [user, logout]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, login, logout, refresh, establishSession }),
    [user, loading, login, logout, refresh, establishSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
