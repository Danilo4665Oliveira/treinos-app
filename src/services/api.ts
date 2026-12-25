import { env, isApiConfigured } from '@/config/env';

import { friendlyErrorMessage, readErrorBody } from './apiErrors';
import { applySetCookie, cookieHeader, originOf, sameJar } from './cookies';
import { sessionStore } from './sessionStore';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string | null = null,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Envia os cookies da sessão e trata 401 como sessão expirada. Padrão: true. */
  auth?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export interface ApiResponse<T> {
  data: T;
  status: number;
}

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

/** Avisado quando uma rota autenticada responde 401 (sessão expirada/revogada). */
export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

const DEFAULT_TIMEOUT_MS = 15_000;

/** Cliente HTTP da bootcamp-treinos-api (sessão do better-auth por cookie). */
export async function apiRequest<T = unknown>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  if (!isApiConfigured) throw new ApiError(friendlyErrorMessage('NOT_CONFIGURED', 0), 0, 'NOT_CONFIGURED');

  const method = options.method ?? 'GET';
  const useSession = options.auth !== false;
  const headers: Record<string, string> = { Accept: 'application/json' };
  // Sem corpo não pode ir Content-Type JSON: o Fastify responde 400 (FST_ERR_CTP_EMPTY_JSON_BODY).
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  // O better-auth exige Origin confiável em POST com cookie (ex.: sign-out); a origem da própria API é confiável.
  const origin = originOf(env.apiUrl);
  if (method !== 'GET' && origin) headers.Origin = origin;

  const jar = await sessionStore.getCookies();
  if (useSession) {
    const cookie = cookieHeader(jar, Date.now());
    if (cookie) headers.Cookie = cookie;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onAbort);

  let response: Response;
  try {
    response = await fetch(`${env.apiUrl}${path}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      credentials: 'omit',
      signal: controller.signal,
    });
  } catch (e) {
    if (options.signal?.aborted) throw e;
    const code = controller.signal.aborted ? 'TIMEOUT' : 'NETWORK_ERROR';
    throw new ApiError(friendlyErrorMessage(code, 0), 0, code);
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', onAbort);
  }

  const nextJar = applySetCookie(jar, response.headers.get('set-cookie'), Date.now());
  if (!sameJar(jar, nextJar)) await sessionStore.setCookies(nextJar);

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    const { code } = readErrorBody(data);
    if (response.status === 401 && useSession) {
      await sessionStore.clear().catch(() => {});
      unauthorizedListeners.forEach((l) => l());
    }
    throw new ApiError(friendlyErrorMessage(code, response.status), response.status, code, data);
  }
  return { data: data as T, status: response.status };
}
