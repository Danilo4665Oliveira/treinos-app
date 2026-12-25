import { useCallback, useEffect, useRef, useState } from 'react';

interface QueryState<T> {
  data: T | null;
  error: Error | null;
  loading: boolean;
  refreshing: boolean;
}

/**
 * Busca dados da API com estados de carregando/erro e pull-to-refresh.
 * `fetcher` deve ser estável (useCallback); `enabled = false` não busca nada.
 */
export function useApiQuery<T>(fetcher: () => Promise<T>, enabled = true) {
  const [state, setState] = useState<QueryState<T>>({ data: null, error: null, loading: enabled, refreshing: false });
  const requestId = useRef(0);

  const run = useCallback(
    async (mode: 'load' | 'refresh') => {
      const id = ++requestId.current;
      setState((s) => ({ ...s, loading: mode === 'load', refreshing: mode === 'refresh', error: null }));
      try {
        const data = await fetcher();
        if (id === requestId.current) setState({ data, error: null, loading: false, refreshing: false });
      } catch (e) {
        if (id === requestId.current)
          setState((s) => ({
            ...s,
            error: e instanceof Error ? e : new Error(String(e)),
            loading: false,
            refreshing: false,
          }));
      }
    },
    [fetcher],
  );

  // Invalida respostas em voo ao trocar de parâmetros ou desmontar.
  const invalidate = useCallback(() => {
    requestId.current++;
  }, []);

  useEffect(() => {
    if (enabled) run('load');
    return invalidate;
  }, [enabled, run, invalidate]);

  const refresh = useCallback(() => run('refresh'), [run]);
  const reload = useCallback(() => run('load'), [run]);

  return { ...state, refresh, reload };
}
