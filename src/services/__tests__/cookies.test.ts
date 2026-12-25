import {
  applySetCookie,
  cookieHeader,
  hasSessionCookie,
  isCookieJar,
  originOf,
  parseSetCookie,
  pruneExpired,
  sameJar,
  splitSetCookieHeader,
} from '../cookies';

const NOW = 1_800_000_000_000;
const SIGN_IN = 'better-auth.session_token=abc.sig%3D; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax';
// Resposta real do sign-out (3 set-cookie juntados pelo React Native com ", ").
const SIGN_OUT = [
  'better-auth.session_token=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax',
  'better-auth.session_data=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax',
  'better-auth.dont_remember=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax',
].join(', ');

describe('splitSetCookieHeader', () => {
  it('separa vários cookies juntados por vírgula', () => {
    expect(splitSetCookieHeader(SIGN_OUT)).toHaveLength(3);
  });

  it('não quebra na vírgula do Expires', () => {
    const parts = splitSetCookieHeader('a=1; Expires=Wed, 21 Oct 2026 07:28:00 GMT; Path=/, b=2');
    expect(parts).toEqual(['a=1; Expires=Wed, 21 Oct 2026 07:28:00 GMT; Path=/', 'b=2']);
  });
});

describe('parseSetCookie', () => {
  it('lê nome, valor e Max-Age', () => {
    expect(parseSetCookie(SIGN_IN, NOW)).toEqual({
      name: 'better-auth.session_token',
      value: 'abc.sig%3D',
      expiresAt: NOW + 604_800_000,
    });
  });

  it('usa Expires quando não há Max-Age', () => {
    expect(parseSetCookie('a=1; Expires=Wed, 21 Oct 2026 07:28:00 GMT', NOW)?.expiresAt).toBe(
      Date.parse('Wed, 21 Oct 2026 07:28:00 GMT'),
    );
  });

  it('Max-Age prevalece sobre Expires', () => {
    expect(parseSetCookie('a=1; Max-Age=10; Expires=Wed, 21 Oct 2026 07:28:00 GMT', NOW)?.expiresAt).toBe(NOW + 10_000);
  });

  it('cookie sem validade é de sessão; entrada inválida vira null', () => {
    expect(parseSetCookie('a=1; Path=/', NOW)?.expiresAt).toBeNull();
    expect(parseSetCookie('semigual', NOW)).toBeNull();
  });
});

describe('pote de cookies', () => {
  it('guarda o cookie do login e monta o header Cookie', () => {
    const jar = applySetCookie({}, SIGN_IN, NOW);
    expect(cookieHeader(jar, NOW)).toBe('better-auth.session_token=abc.sig%3D');
    expect(hasSessionCookie(jar, NOW)).toBe(true);
  });

  it('o sign-out (Max-Age=0) apaga a sessão', () => {
    const jar = applySetCookie(applySetCookie({}, SIGN_IN, NOW), SIGN_OUT, NOW);
    expect(jar).toEqual({});
    expect(hasSessionCookie(jar, NOW)).toBe(false);
  });

  it('cookie expirado não é enviado nem conta como sessão', () => {
    const jar = applySetCookie({}, SIGN_IN, NOW);
    const later = NOW + 604_800_001;
    expect(cookieHeader(jar, later)).toBe('');
    expect(hasSessionCookie(jar, later)).toBe(false);
    expect(pruneExpired(jar, later)).toEqual({});
  });

  it('reconhece o prefixo __Secure- (HTTPS)', () => {
    const jar = applySetCookie({}, '__Secure-better-auth.session_token=x; Max-Age=60; Secure', NOW);
    expect(hasSessionCookie(jar, NOW)).toBe(true);
  });

  it('sem set-cookie devolve o mesmo pote', () => {
    const jar = applySetCookie({}, SIGN_IN, NOW);
    expect(applySetCookie(jar, null, NOW)).toBe(jar);
  });

  it('compara potes e valida o formato salvo', () => {
    const a = applySetCookie({}, SIGN_IN, NOW);
    expect(sameJar(a, { ...a })).toBe(true);
    expect(sameJar(a, {})).toBe(false);
    expect(isCookieJar(a)).toBe(true);
    expect(isCookieJar({ x: { value: 1, expiresAt: null } })).toBe(false);
    expect(isCookieJar([])).toBe(false);
    expect(isCookieJar(null)).toBe(false);
  });
});

describe('originOf', () => {
  it('extrai a origem da URL da API', () => {
    expect(originOf('http://192.168.0.10:8080')).toBe('http://192.168.0.10:8080');
    expect(originOf('https://api.fit.ai/v1')).toBe('https://api.fit.ai');
    expect(originOf('localhost:8080')).toBeNull();
  });
});
