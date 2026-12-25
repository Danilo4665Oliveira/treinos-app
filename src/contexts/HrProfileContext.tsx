import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { EMPTY_HR_PROFILE, resolveHrSettings, type HrProfile, type HrSettings } from '@/features/heartRate/engine/zones';
import { storage } from '@/services/storage';

const STORAGE_KEY = 'fitai.hr-profile';

interface HrProfileContextValue {
  profile: HrProfile;
  /** Parâmetros efetivos das zonas; null enquanto idade/FCmax não forem informadas. */
  settings: HrSettings | null;
  saveProfile: (profile: HrProfile) => Promise<void>;
}

const HrProfileContext = createContext<HrProfileContextValue | null>(null);

export function HrProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<HrProfile>(EMPTY_HR_PROFILE);

  useEffect(() => {
    let cancelled = false;
    storage
      .getJson<HrProfile>(STORAGE_KEY)
      .then((saved) => {
        if (!cancelled && saved) setProfile({ ...EMPTY_HR_PROFILE, ...saved });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const saveProfile = useCallback(async (next: HrProfile) => {
    setProfile(next);
    await storage.setJson(STORAGE_KEY, next);
  }, []);

  const value = useMemo(
    () => ({ profile, settings: resolveHrSettings(profile), saveProfile }),
    [profile, saveProfile],
  );
  return <HrProfileContext.Provider value={value}>{children}</HrProfileContext.Provider>;
}

export function useHrProfile(): HrProfileContextValue {
  const ctx = useContext(HrProfileContext);
  if (!ctx) throw new Error('useHrProfile deve ser usado dentro de <HrProfileProvider>');
  return ctx;
}
