import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { refreshSession, setRefreshHandler, Session } from "./api";

const storageKey = "myosu.session";

type Stored = { accessToken: string; refreshToken: string };

type AuthValue = {
  ready: boolean;
  token: string | null;
  signIn: (session: Session) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthValue | null>(null);

function readStored(): Stored | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(storageKey);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    if (!("accessToken" in parsed) || !("refreshToken" in parsed)) return null;
    const accessToken = parsed.accessToken;
    const refreshToken = parsed.refreshToken;
    if (typeof accessToken !== "string" || typeof refreshToken !== "string") return null;
    return { accessToken, refreshToken };
  } catch {
    return null;
  }
}

function writeStored(value: Stored | null) {
  if (typeof localStorage === "undefined") return;
  if (value == null) localStorage.removeItem(storageKey);
  else localStorage.setItem(storageKey, JSON.stringify(value));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Stored | null>(null);

  useEffect(() => {
    setSession(readStored());
    setReady(true);
  }, []);

  useEffect(() => {
    setRefreshHandler(async () => {
      const current = readStored();
      if (!current) return null;
      try {
        const next = await refreshSession(current.refreshToken);
        const stored = { accessToken: next.accessToken, refreshToken: next.refreshToken };
        writeStored(stored);
        setSession(stored);
        return stored.accessToken;
      } catch {
        writeStored(null);
        setSession(null);
        return null;
      }
    });
    return () => setRefreshHandler(null);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      ready,
      token: session?.accessToken ?? null,
      signIn: (next) => {
        const stored = { accessToken: next.accessToken, refreshToken: next.refreshToken };
        writeStored(stored);
        setSession(stored);
      },
      signOut: () => {
        writeStored(null);
        setSession(null);
      },
    }),
    [ready, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider가 없습니다.");
  return value;
}
