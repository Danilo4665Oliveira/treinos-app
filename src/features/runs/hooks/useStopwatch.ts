import { useCallback, useState } from 'react';

import {
  initialStopwatch,
  pauseStopwatch,
  resumeStopwatch,
  startStopwatch,
  stopStopwatch,
  stopwatchElapsed,
  type StopwatchState,
} from '../engine/stopwatch';
import { useNow } from './useNow';

export function useStopwatch() {
  const [state, setState] = useState<StopwatchState>(initialStopwatch);
  const now = useNow(state.status === 'running', 250);

  return {
    state,
    /** Relógio da UI (atualizado enquanto o cronômetro roda). */
    now,
    status: state.status,
    elapsedMs: stopwatchElapsed(state, now),
    start: useCallback(() => setState((s) => startStopwatch(s, Date.now())), []),
    pause: useCallback(() => setState((s) => pauseStopwatch(s, Date.now())), []),
    resume: useCallback(() => setState((s) => resumeStopwatch(s, Date.now())), []),
    /** `at`: instante do fim (ex.: captura do ponto de GPS que atingiu a meta); padrão: agora. */
    stop: useCallback((at?: number) => setState((s) => stopStopwatch(s, at ?? Date.now())), []),
  };
}
