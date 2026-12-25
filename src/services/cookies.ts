/**
 * Pote de cookies mínimo para a sessão do better-auth.
 *
 * O backend autentica por cookie (`better-auth.session_token`, assinado) e não tem o plugin `bearer()`.
 * No app guardamos os cookies recebidos em `set-cookie` no SecureStore e os reenviamos no header `Cookie`,
 * com `credentials: 'omit'` para o cookie jar nativo (NSURLSession / OkHttp) não interferir — mesma
 * estratégia do `@better-auth/expo`.
 */

export interface StoredCookie {
  value: string;
  /** Epoch em ms; null = cookie de sessão (sem Max-Age/Expires). */
  expiresAt: number | null;
}

export type CookieJar = Record<string, StoredCookie>;

interface ParsedSetCookie {
  name: string;
  value: string;
  expiresAt: number | null;
}

/**
 * O React Native junta vários `set-cookie` num único header separado por vírgula. A vírgula também aparece em
 * `Expires=Wed, 21 Oct ...`, então só quebramos onde a vírgula é seguida de `nome=`.
 */
export function splitSetCookieHeader(header: string): string[] {
  return header
    .split(/,(?=\s*[!#$%&'*+\-.^_`|~0-9A-Za-z]+=)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseSetCookie(raw: string, now: number): ParsedSetCookie | null {
  const [pair = '', ...attrs] = raw.split(';');
  const eq = pair.indexOf('=');
  if (eq <= 0) return null;
  const name = pair.slice(0, eq).trim();
  const value = pair.slice(eq + 1).trim();
  let expiresAt: number | null = null;
  let maxAgeSeen = false;
  for (const attr of attrs) {
    const [k = '', ...rest] = attr.split('=');
    const key = k.trim().toLowerCase();
    const v = rest.join('=').trim();
    if (key === 'max-age') {
      const secs = Number(v);
      if (Number.isFinite(secs)) {
        expiresAt = now + secs * 1000;
        maxAgeSeen = true;
      }
    } else if (key === 'expires' && !maxAgeSeen) {
      const t = Date.parse(v);
      if (Number.isFinite(t)) expiresAt = t;
    }
  }
  return { name, value, expiresAt };
}

/** Aplica um header `set-cookie` ao pote: cookie vazio ou expirado é removido. */
export function applySetCookie(jar: CookieJar, header: string | null, now: number): CookieJar {
  if (!header) return jar;
  const next: CookieJar = { ...jar };
  for (const raw of splitSetCookieHeader(header)) {
    const c = parseSetCookie(raw, now);
    if (!c) continue;
    if (c.value === '' || (c.expiresAt !== null && c.expiresAt <= now)) delete next[c.name];
    else next[c.name] = { value: c.value, expiresAt: c.expiresAt };
  }
  return next;
}

export function pruneExpired(jar: CookieJar, now: number): CookieJar {
  const next: CookieJar = {};
  for (const [name, c] of Object.entries(jar)) if (c.expiresAt === null || c.expiresAt > now) next[name] = c;
  return next;
}

export function cookieHeader(jar: CookieJar, now: number): string {
  return Object.entries(pruneExpired(jar, now))
    .map(([name, c]) => `${name}=${c.value}`)
    .join('; ');
}

/** `better-auth.session_token` (ou `__Secure-better-auth.session_token` em HTTPS). */
export function hasSessionCookie(jar: CookieJar, now: number): boolean {
  return Object.keys(pruneExpired(jar, now)).some((name) => name.endsWith('session_token'));
}

export function sameJar(a: CookieJar, b: CookieJar): boolean {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => {
    const x = a[k];
    const y = b[k];
    return !!x && !!y && x.value === y.value && x.expiresAt === y.expiresAt;
  });
}

export function isCookieJar(v: unknown): v is CookieJar {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  return Object.values(v).every(
    (c) =>
      typeof c === 'object' &&
      c !== null &&
      typeof (c as StoredCookie).value === 'string' &&
      ((c as StoredCookie).expiresAt === null || typeof (c as StoredCookie).expiresAt === 'number'),
  );
}

/** `http://192.168.0.10:8080/api` → `http://192.168.0.10:8080` (o better-auth confia na origem da própria API). */
export function originOf(url: string): string | null {
  const m = /^(https?:\/\/[^/?#]+)/i.exec(url);
  return m?.[1] ?? null;
}
