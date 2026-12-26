import { apiRequest } from '@/services/api';
import { ApiParseError, obj, type Obj } from '@/services/parse';

import type { HrProfile } from '../engine/zones';

function intOrNull(o: Obj, key: keyof HrProfile): number | null {
  const v = o[key];
  if (v === null || v === undefined) return null;
  if (typeof v !== 'number' || !Number.isInteger(v)) throw new ApiParseError(`perfil.${key}`, 'inteiro ou null');
  return v;
}

/** `{ age, maxHr, restingHr }` (inteiros ou null). */
export function parseHrProfile(v: unknown): HrProfile {
  const o = obj(v, 'perfil');
  return { age: intOrNull(o, 'age'), maxHr: intOrNull(o, 'maxHr'), restingHr: intOrNull(o, 'restingHr') };
}

export const isEmptyHrProfile = (p: HrProfile) => p.age === null && p.maxHr === null && p.restingHr === null;

/**
 * Decide o perfil ao entrar na conta (local primeiro):
 * - alteração local ainda não enviada → envia a local;
 * - perfil salvo na conta → usa o da conta;
 * - conta sem perfil e aparelho com perfil → envia o do aparelho (primeiro login).
 */
export function reconcileHrProfile(
  local: HrProfile,
  localDirty: boolean,
  remote: HrProfile,
): { profile: HrProfile; push: boolean } {
  if (localDirty && !isEmptyHrProfile(local)) return { profile: local, push: true };
  if (!isEmptyHrProfile(remote)) return { profile: remote, push: false };
  return { profile: local, push: !isEmptyHrProfile(local) };
}

export const hrProfileApi = {
  /** `GET /me/hr-profile` — tudo null se nunca salvo. */
  async get(): Promise<HrProfile> {
    const { data } = await apiRequest('/me/hr-profile');
    return parseHrProfile(data);
  },
  /** `PUT /me/hr-profile` — os três campos são obrigatórios (null = não informado). */
  async put(profile: HrProfile): Promise<HrProfile> {
    const body: HrProfile = { age: profile.age, maxHr: profile.maxHr, restingHr: profile.restingHr };
    const { data } = await apiRequest('/me/hr-profile', { method: 'PUT', body });
    return parseHrProfile(data);
  },
};
