import { useCallback, useEffect, useState } from 'react';

import { isApiConfigured } from '@/config/env';
import { apiRequest } from '@/services/api';

export type ApiHealth = 'unconfigured' | 'checking' | 'online' | 'offline';

/** Verifica se a API responde (`GET /`, rota pública do backend). */
export function useApiHealth() {
  const [health, setHealth] = useState<ApiHealth>(isApiConfigured ? 'checking' : 'unconfigured');

  const check = useCallback(async () => {
    if (!isApiConfigured) return;
    setHealth('checking');
    try {
      await apiRequest('/', { auth: false, timeoutMs: 5_000 });
      setHealth('online');
    } catch {
      setHealth('offline');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- dispara a verificação inicial (assíncrona)
    check();
  }, [check]);

  return { health, check };
}
