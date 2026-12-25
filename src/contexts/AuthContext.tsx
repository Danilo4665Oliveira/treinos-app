import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { isApiConfigured } from '@/config/env';
import { readCachedUser } from '@/features/account/parsers';
import { ApiError, onUnauthorized } from '@/services/api';
import * as auth from '@/services/auth';
import type { AuthUser } from '@/services/auth';
import { sessionStore } from '@/services/sessionStore';

/**
 * - `signedOut`: sem sessão e sem ter escolhido o modo visitante → tela de login.
 * - `guest`: modo visitante (corridas, cinta e histórico funcionam sem API).
 * - `authenticated`: sessão do better-auth salva (validada no servidor ou, offline, a última conhecida).
 */
export type AuthStatus = 'loading' | 'signedOut' | 'guest' | 'authenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  /** Motivo de ter caído na tela de login (ex.: sessão expirada). */
  notice: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  continueAsGuest: () => void;
}

const GUEST_KEY = 'fitai.auth.guest';
const EXPIRED_NOTICE = 'Sua sessão expirou. Entre novamente.';

const AuthContext = createContext<AuthContextValue | null>(null);

async function restore(): Promise<{ status: AuthStatus; user: AuthUser | null; notice: string | null }> {
  const guest = (await AsyncStorage.getItem(GUEST_KEY).catch(() => null)) === '1';
  const fallback = { status: guest ? ('guest' as const) : ('signedOut' as const), user: null };
  if (!isApiConfigured || !(await auth.hasStoredSession())) return { ...fallback, notice: null };
  try {
    const user = await auth.getSession();
    return user ? { status: 'authenticated', user, notice: null } : { ...fallback, notice: EXPIRED_NOTICE };
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      await sessionStore.clear().catch(() => {});
      return { ...fallback, notice: EXPIRED_NOTICE };
    }
    // Sem rede/servidor fora do ar: mantém a sessão salva com o último usuário conhecido.
    const cached = readCachedUser(await sessionStore.getUser());
    return cached ? { status: 'authenticated', user: cached, notice: null } : { ...fallback, notice: null };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ status: AuthStatus; user: AuthUser | null; notice: string | null }>({
    status: 'loading',
    user: null,
    notice: null,
  });

  useEffect(() => {
    let cancelled = false;
    restore().then((s) => {
      if (!cancelled) setState(s);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // 401 em qualquer rota autenticada: o apiRequest já apagou os cookies; volta para o login.
  useEffect(
    () =>
      onUnauthorized(() => {
        AsyncStorage.removeItem(GUEST_KEY).catch(() => {});
        setState((s) =>
          s.status === 'authenticated' ? { status: 'signedOut', user: null, notice: EXPIRED_NOTICE } : s,
        );
      }),
    [],
  );

  const authenticated = useCallback((user: AuthUser) => {
    AsyncStorage.removeItem(GUEST_KEY).catch(() => {});
    setState({ status: 'authenticated', user, notice: null });
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => authenticated(await auth.signInWithEmail(email, password)),
    [authenticated],
  );

  const signUp = useCallback(
    async (name: string, email: string, password: string) =>
      authenticated(await auth.signUpWithEmail(name, email, password)),
    [authenticated],
  );

  const signOut = useCallback(async () => {
    await auth.signOut().catch(() => {});
    await AsyncStorage.removeItem(GUEST_KEY).catch(() => {});
    setState({ status: 'signedOut', user: null, notice: null });
  }, []);

  const continueAsGuest = useCallback(() => {
    AsyncStorage.setItem(GUEST_KEY, '1').catch(() => {});
    setState({ status: 'guest', user: null, notice: null });
  }, []);

  const value = useMemo(
    () => ({ ...state, signIn, signUp, signOut, continueAsGuest }),
    [state, signIn, signUp, signOut, continueAsGuest],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>.');
  return ctx;
}
