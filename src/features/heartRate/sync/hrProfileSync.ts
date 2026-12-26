import { ApiError } from '@/services/api';

import { isEmptyHrProfile, reconcileHrProfile } from '../api/hrProfileApi';
import { EMPTY_HR_PROFILE, type HrProfile } from '../engine/zones';

export interface JsonStorage {
  getJson<T>(key: string): Promise<T | null>;
  setJson(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface HrProfileRemote {
  get(): Promise<HrProfile>;
  put(profile: HrProfile): Promise<HrProfile>;
}

/** `account`: salvo também na conta; `device`: só no aparelho (visitante ou sem conexão — envia depois). */
export type HrProfileSaveResult = 'account' | 'device';

/** Perfil do visitante (mesma chave usada antes do login existir). */
export const GUEST_HR_PROFILE_KEY = 'fitai.hr-profile';

/** Cada conta tem a própria cópia no aparelho; perfil de uma conta nunca aparece para visitante ou outra conta. */
const keysFor = (userId: string | null) =>
  userId
    ? { profile: `fitai.hr-profile.user.${userId}`, dirty: `fitai.hr-profile.pending.user.${userId}` }
    : { profile: GUEST_HR_PROFILE_KEY, dirty: null };

export class LocalSaveError extends Error {
  constructor() {
    super('Não foi possível salvar o perfil no aparelho.');
    this.name = 'LocalSaveError';
  }
}

/**
 * Perfil de FC no aparelho (por conta) sincronizado com `GET/PUT /me/hr-profile`. Todas as operações passam por
 * uma fila: uma sincronização em andamento nunca sobrescreve uma edição feita depois dela.
 */
export function createHrProfileSync({ storage, api }: { storage: JsonStorage; api: HrProfileRemote }) {
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
    const next = queue.then(task, task);
    queue = next.catch(() => {});
    return next;
  };

  async function readLocal(userId: string | null): Promise<{ profile: HrProfile; dirty: boolean }> {
    const keys = keysFor(userId);
    try {
      const [saved, dirty] = await Promise.all([
        storage.getJson<HrProfile>(keys.profile),
        keys.dirty ? storage.getJson<string>(keys.dirty) : null,
      ]);
      return { profile: { ...EMPTY_HR_PROFILE, ...saved }, dirty: dirty === '1' };
    } catch {
      return { profile: EMPTY_HR_PROFILE, dirty: false };
    }
  }

  async function writeLocal(userId: string | null, profile: HrProfile, dirty: boolean): Promise<void> {
    const keys = keysFor(userId);
    await Promise.all([
      storage.setJson(keys.profile, profile),
      keys.dirty ? (dirty ? storage.setJson(keys.dirty, '1') : storage.remove(keys.dirty)) : undefined,
    ]);
  }

  return {
    /** Perfil guardado no aparelho para a conta (ou para o visitante, com `null`). */
    load(userId: string | null): Promise<HrProfile> {
      return enqueue(async () => (await readLocal(userId)).profile);
    },

    /**
     * Concilia com a conta: alteração pendente vence; senão vale a da conta; conta vazia recebe o perfil do
     * aparelho (o da conta ou, na primeira vez, o do visitante). Devolve o perfil resultante, ou null se a API
     * não respondeu.
     */
    sync(userId: string): Promise<HrProfile | null> {
      return enqueue(async () => {
        const saved = await readLocal(userId);
        const candidate =
          isEmptyHrProfile(saved.profile) && !saved.dirty ? (await readLocal(null)).profile : saved.profile;
        try {
          const { profile, push } = reconcileHrProfile(candidate, saved.dirty, await api.get());
          const stored = push ? await api.put(profile) : profile;
          await writeLocal(userId, stored, false).catch(() => {});
          return stored;
        } catch (e) {
          // Recusado pela API (400): fica o do aparelho, sem tentar de novo a cada abertura.
          if (e instanceof ApiError && e.status === 400) await writeLocal(userId, saved.profile, false).catch(() => {});
          return null;
        }
      });
    },

    /** Lança `ApiError` (400) se a API recusar o perfil e `LocalSaveError` se nem o aparelho conseguir guardá-lo. */
    save(userId: string | null, next: HrProfile): Promise<{ profile: HrProfile; savedTo: HrProfileSaveResult }> {
      return enqueue(async () => {
        if (userId) {
          try {
            const stored = await api.put(next);
            await writeLocal(userId, stored, false).catch(() => {});
            return { profile: stored, savedTo: 'account' as const };
          } catch (e) {
            if (e instanceof ApiError && e.status === 400) throw e;
          }
        }
        try {
          await writeLocal(userId, next, userId !== null);
        } catch {
          throw new LocalSaveError();
        }
        return { profile: next, savedTo: 'device' as const };
      });
    },
  };
}
