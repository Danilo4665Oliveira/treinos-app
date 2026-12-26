import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { hrProfileApi } from '@/features/heartRate/api/hrProfileApi';
import {
  EMPTY_HR_PROFILE,
  resolveHrSettings,
  type HrProfile,
  type HrSettings,
} from '@/features/heartRate/engine/zones';
import { createHrProfileSync, type HrProfileSaveResult } from '@/features/heartRate/sync/hrProfileSync';
import { storage } from '@/services/storage';

export type { HrProfileSaveResult } from '@/features/heartRate/sync/hrProfileSync';

interface HrProfileContextValue {
  profile: HrProfile;
  /** Parâmetros efetivos das zonas; null enquanto idade/FCmax não forem informadas. */
  settings: HrSettings | null;
  /** Lança `ApiError` se a API recusar o perfil (400) e erro se nem o aparelho conseguir guardá-lo. */
  saveProfile: (profile: HrProfile) => Promise<HrProfileSaveResult>;
}

const HrProfileContext = createContext<HrProfileContextValue | null>(null);

const hrProfileSync = createHrProfileSync({ storage, api: hrProfileApi });

/**
 * Perfil de FC (idade, FCmax, FC de repouso) que alimenta as zonas. Fica no aparelho, separado por conta, e,
 * logado, sincroniza com `GET/PUT /me/hr-profile`.
 */
export function HrProfileProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const userId = status === 'authenticated' ? (user?.id ?? null) : null;
  // Guarda de quem é o perfil carregado: ao trocar de conta/sair, o anterior deixa de aparecer na hora.
  const [loaded, setLoaded] = useState<{ userId: string | null; profile: HrProfile } | null>(null);
  const profile = loaded && loaded.userId === userId ? loaded.profile : EMPTY_HR_PROFILE;

  useEffect(() => {
    let cancelled = false;
    const show = (p: HrProfile | null) => {
      if (!cancelled && p) setLoaded({ userId, profile: p });
    };
    hrProfileSync.load(userId).then(show, () => {});
    if (userId) hrProfileSync.sync(userId).then(show, () => {});
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const saveProfile = useCallback(
    async (next: HrProfile): Promise<HrProfileSaveResult> => {
      const { profile: saved, savedTo } = await hrProfileSync.save(userId, next);
      setLoaded({ userId, profile: saved });
      return savedTo;
    },
    [userId],
  );

  const value = useMemo(() => ({ profile, settings: resolveHrSettings(profile), saveProfile }), [profile, saveProfile]);
  return <HrProfileContext.Provider value={value}>{children}</HrProfileContext.Provider>;
}

export function useHrProfile(): HrProfileContextValue {
  const ctx = useContext(HrProfileContext);
  if (!ctx) throw new Error('useHrProfile deve ser usado dentro de <HrProfileProvider>');
  return ctx;
}
