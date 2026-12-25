import { obj, optStr, num, str, type Obj } from '@/services/parse';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

/** `GET /me`: dados físicos do usuário; `null` enquanto o cadastro não estiver completo. */
export interface UserTrainData {
  userName: string;
  weightKg: number;
  heightCm: number;
  age: number;
  bodyFatPercentage: number;
}

export function parseAuthUser(v: unknown, path = 'user'): AuthUser {
  const o = obj(v, path);
  return {
    id: str(o, 'id', path),
    name: str(o, 'name', path),
    email: str(o, 'email', path),
    image: optStr(o, 'image', path),
  };
}

/** Resposta de `POST /api/auth/sign-in/email` e `/sign-up/email`: `{ token, user, ... }`. */
export function parseAuthResponse(v: unknown): AuthUser {
  return parseAuthUser(obj(v, 'resposta').user);
}

/** `GET /api/auth/get-session`: `{ session, user }` ou `null` (sem sessão válida). */
export function parseSessionResponse(v: unknown): { user: AuthUser; expiresAt: string } | null {
  if (v === null || v === undefined || v === '') return null;
  const o = obj(v, 'resposta');
  const session = obj(o.session, 'session');
  return { user: parseAuthUser(o.user), expiresAt: str(session, 'expiresAt', 'session') };
}

export function parseUserTrainData(v: unknown): UserTrainData | null {
  if (v === null || v === undefined || v === '') return null;
  const o: Obj = obj(v, 'me');
  return {
    userName: str(o, 'userName', 'me'),
    weightKg: num(o, 'weightInGrams', 'me') / 1000,
    heightCm: num(o, 'heightInCentimeters', 'me'),
    age: num(o, 'age', 'me'),
    bodyFatPercentage: num(o, 'bodyFatPercentage', 'me'),
  };
}

/** Usuário salvo localmente (para abrir o app offline com a sessão salva). */
export function readCachedUser(v: unknown): AuthUser | null {
  try {
    return v ? parseAuthUser(v) : null;
  } catch {
    return null;
  }
}
