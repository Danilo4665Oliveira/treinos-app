import { parseAuthResponse, parseSessionResponse, type AuthUser } from '@/features/account/parsers';

import { apiRequest, ApiError } from './api';
import { hasSessionCookie } from './cookies';
import { sessionStore } from './sessionStore';

/**
 * Autenticação no better-auth da bootcamp-treinos-api (montado em /api/auth, sessão por cookie):
 *   POST /api/auth/sign-up/email   { name, email, password } → { token, user } + set-cookie
 *   POST /api/auth/sign-in/email   { email, password }       → { redirect, token, user } + set-cookie
 *   GET  /api/auth/get-session                               → { session, user } | null
 *   POST /api/auth/sign-out        {}                        → { success } (exige Origin confiável)
 * O cookie assinado `better-auth.session_token` é guardado e reenviado pelo `apiRequest`.
 */

export type { AuthUser } from '@/features/account/parsers';

async function ensureSessionCookie() {
  if (!hasSessionCookie(await sessionStore.getCookies(), Date.now())) {
    throw new ApiError('O servidor não devolveu o cookie de sessão. Verifique a URL da API.', 0, 'NO_SESSION_COOKIE');
  }
}

async function authenticate(path: string, body: Record<string, string>): Promise<AuthUser> {
  await sessionStore.clear();
  const { data } = await apiRequest(path, { method: 'POST', body, auth: false });
  const user = parseAuthResponse(data);
  await ensureSessionCookie();
  await sessionStore.setUser(user);
  return user;
}

export function signInWithEmail(email: string, password: string): Promise<AuthUser> {
  return authenticate('/api/auth/sign-in/email', { email, password });
}

export function signUpWithEmail(name: string, email: string, password: string): Promise<AuthUser> {
  return authenticate('/api/auth/sign-up/email', { name, email, password });
}

export async function hasStoredSession(): Promise<boolean> {
  return hasSessionCookie(await sessionStore.getCookies(), Date.now());
}

/** Valida a sessão salva no servidor. `null` = sessão inválida/expirada (cookies apagados). */
export async function getSession(): Promise<AuthUser | null> {
  const { data } = await apiRequest('/api/auth/get-session');
  const session = parseSessionResponse(data);
  if (!session) {
    await sessionStore.clear();
    return null;
  }
  await sessionStore.setUser(session.user);
  return session.user;
}

/** Revoga a sessão no servidor quando possível; os cookies locais são apagados sempre. */
export async function signOut(): Promise<void> {
  try {
    await apiRequest('/api/auth/sign-out', { method: 'POST', body: {}, auth: true, timeoutMs: 5_000 });
  } finally {
    await sessionStore.clear();
  }
}
