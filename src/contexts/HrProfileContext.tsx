import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { hrProfileApi, reconcileHrProfile } from '@/features/heartRate/api/hrProfileApi';
import {
  EMPTY_HR_PROFILE,
  resolveHrSettings,
  type HrProfile,
  type HrSettings,
} from '@/features/heartRate/engine/zones';
import { ApiError } from '@/services/api';
import { storage } from '@/services/storage';

const STORAGE_KEY = 'fitai.hr-profile';
/** '1' enquanto houver alteração local ainda não enviada para a conta. */
const DIRTY_KEY = 'fitai.hr-profile.pending';

/** `account`: salvo também na conta; `device`: só no aparelho (visitante ou sem conexão — envia depois). */
export type HrProfileSaveResult = 'account' | 'device';

interface HrProfileContextValue {
  profile: HrProfile;
  /** Parâmetros efetivos das zonas; null enquanto idade/FCmax não forem informadas. */
  settings: HrSettings | null;
  /** Lança `ApiError` se a API recusar o perfil (400). */
  saveProfile: (profile: HrProfile) => Promise<HrProfileSaveResult>;
}

const HrProfileContext = createContext<HrProfileContextValue | null>(null);

/**
 * Perfil de FC (idade, FCmax, FC de repouso) que alimenta as zonas. Fica no aparelho e, logado,
 * sincroniza com `GET/PUT /me/hr-profile`.
 */
export function HrProfileProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const userId = status === 'authenticated' ? (user?.id ?? null) : null;
  const [profile, setProfile] = useState<HrProfile>(EMPTY_HR_PROFILE);

  const local = useRef<Promise<{ profile: HrProfile; dirty: boolean }> | null>(null);
  if (local.current === null) {
    local.current = Promise.all([storage.getJson<HrProfile>(STORAGE_KEY), storage.getJson<string>(DIRTY_KEY)])
      .then(([saved, dirty]) => ({ profile: { ...EMPTY_HR_PROFILE, ...saved }, dirty: dirty === '1' }))
      .catch(() => ({ profile: EMPTY_HR_PROFILE, dirty: false }));
  }

  const storeLocal = useCallback(async (next: HrProfile, dirty: boolean) => {
    local.current = Promise.resolve({ profile: next, dirty });
    await Promise.all([
      storage.setJson(STORAGE_KEY, next),
      dirty ? storage.setJson(DIRTY_KEY, '1') : storage.remove(DIRTY_KEY),
    ]).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await local.current!;
      if (cancelled) return;
      setProfile(saved.profile);
      if (!userId) return;
      try {
        const { profile: next, push } = reconcileHrProfile(saved.profile, saved.dirty, await hrProfileApi.get());
        const stored = push ? await hrProfileApi.put(next) : next;
        if (cancelled) return;
        setProfile(stored);
        await storeLocal(stored, false);
      } catch (e) {
        // Recusado pela API (400): fica o do aparelho, sem tentar de novo a cada abertura.
        if (e instanceof ApiError && e.status === 400) await storeLocal(saved.profile, false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, storeLocal]);

  const saveProfile = useCallback(
    async (next: HrProfile): Promise<HrProfileSaveResult> => {
      if (userId) {
        try {
          const stored = await hrProfileApi.put(next);
          setProfile(stored);
          await storeLocal(stored, false);
          return 'account';
        } catch (e) {
          if (e instanceof ApiError && e.status === 400) throw e;
        }
      }
      setProfile(next);
      await storeLocal(next, true);
      return 'device';
    },
    [userId, storeLocal],
  );

  const value = useMemo(() => ({ profile, settings: resolveHrSettings(profile), saveProfile }), [profile, saveProfile]);
  return <HrProfileContext.Provider value={value}>{children}</HrProfileContext.Provider>;
}

export function useHrProfile(): HrProfileContextValue {
  const ctx = useContext(HrProfileContext);
  if (!ctx) throw new Error('useHrProfile deve ser usado dentro de <HrProfileProvider>');
  return ctx;
}
