import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { isApiConfigured } from '@/config/env';
import { ApiError } from '@/services/api';
import * as auth from '@/services/auth';
import type { AuthUser } from '@/services/auth';
import { tokenStorage } from '@/services/tokenStorage';

type AuthStatus = 'loading' | 'authenticated' | 'guest';

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Autenticação OPCIONAL: o app funciona como convidado (as corridas não
 * dependem de login). Se houver token salvo, tenta restaurar a sessão.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const restored = isApiConfigured ? await auth.getSession() : null;
        if (cancelled) return;
        setUser(restored);
        setStatus(restored ? 'authenticated' : 'guest');
      } catch (err) {
        if (cancelled) return;
        // Só descarta o token se o servidor o rejeitou; falha de rede (offline) mantém a sessão salva.
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          await tokenStorage.clear().catch(() => {});
        }
        setStatus('guest');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const u = await auth.signInWithEmail(email, password);
    setUser(u);
    setStatus('authenticated');
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const u = await auth.signUpWithEmail(name, email, password);
    setUser(u);
    setStatus('authenticated');
  }, []);

  const signOut = useCallback(async () => {
    await auth.signOut().catch(() => {});
    setUser(null);
    setStatus('guest');
  }, []);

  const value = useMemo(() => ({ status, user, signIn, signUp, signOut }), [status, user, signIn, signUp, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>.');
  return ctx;
}
