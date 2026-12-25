import { apiRequest } from './api';
import { tokenStorage } from './tokenStorage';

/**
 * Autenticação contra o better-auth da bootcamp-treinos-api.
 *
 * Endpoints padrão do better-auth (montado em /api/auth):
 *   POST /api/auth/sign-up/email   { name, email, password }
 *   POST /api/auth/sign-in/email   { email, password }
 *   GET  /api/auth/get-session
 *   POST /api/auth/sign-out
 *
 * Em mobile não há cookies de navegador, então usamos o token da sessão como
 * `Authorization: Bearer` (requer o plugin `bearer()` do better-auth no backend,
 * que devolve o token no header `set-auth-token`). Alternativa futura:
 * `@better-auth/expo` + `expoClient` no app e `expo()` no servidor.
 */

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
}

interface AuthResponse {
  token?: string | null;
  user: AuthUser;
}

interface SessionResponse {
  user: AuthUser;
  session: { token?: string; expiresAt: string };
}

const AUTH_PREFIX = '/api/auth';

async function persistToken(headers: Headers, body: AuthResponse) {
  const token = headers.get('set-auth-token') ?? body.token;
  if (token) await tokenStorage.set(token);
}

export async function signInWithEmail(email: string, password: string): Promise<AuthUser> {
  const { data, headers } = await apiRequest<AuthResponse>(`${AUTH_PREFIX}/sign-in/email`, {
    method: 'POST',
    body: { email, password },
    auth: false,
  });
  await persistToken(headers, data);
  return data.user;
}

export async function signUpWithEmail(name: string, email: string, password: string): Promise<AuthUser> {
  const { data, headers } = await apiRequest<AuthResponse>(`${AUTH_PREFIX}/sign-up/email`, {
    method: 'POST',
    body: { name, email, password },
    auth: false,
  });
  await persistToken(headers, data);
  return data.user;
}

export async function getSession(): Promise<AuthUser | null> {
  const token = await tokenStorage.get();
  if (!token) return null;
  const { data } = await apiRequest<SessionResponse | null>(`${AUTH_PREFIX}/get-session`);
  return data?.user ?? null;
}

export async function signOut(): Promise<void> {
  try {
    await apiRequest(`${AUTH_PREFIX}/sign-out`, { method: 'POST', body: {} });
  } finally {
    await tokenStorage.clear();
  }
}
