/**
 * Cronômetro puro baseado em timestamps, usado na corrida por distância.
 * O tempo decorrido é sempre derivado de `Date.now()`, sem acumular drift.
 */

export type StopwatchStatus = 'idle' | 'running' | 'paused' | 'stopped';

export interface StopwatchState {
  status: StopwatchStatus;
  /** Tempo acumulado em segmentos anteriores (ms). */
  accumulatedMs: number;
  segmentStartedAt: number | null;
  startedAt: number | null;
  endedAt: number | null;
}

export const initialStopwatch: StopwatchState = {
  status: 'idle',
  accumulatedMs: 0,
  segmentStartedAt: null,
  startedAt: null,
  endedAt: null,
};

export function stopwatchElapsed(state: StopwatchState, now: number): number {
  if (state.status === 'running' && state.segmentStartedAt !== null) {
    return state.accumulatedMs + Math.max(0, now - state.segmentStartedAt);
  }
  return state.accumulatedMs;
}

export function startStopwatch(state: StopwatchState, now: number): StopwatchState {
  if (state.status !== 'idle') return state;
  return { ...state, status: 'running', segmentStartedAt: now, startedAt: now };
}

export function pauseStopwatch(state: StopwatchState, now: number): StopwatchState {
  if (state.status !== 'running') return state;
  return { ...state, status: 'paused', accumulatedMs: stopwatchElapsed(state, now), segmentStartedAt: null };
}

export function resumeStopwatch(state: StopwatchState, now: number): StopwatchState {
  if (state.status !== 'paused') return state;
  return { ...state, status: 'running', segmentStartedAt: now };
}

export function stopStopwatch(state: StopwatchState, now: number): StopwatchState {
  if (state.status !== 'running' && state.status !== 'paused') return state;
  return {
    ...state,
    status: 'stopped',
    accumulatedMs: stopwatchElapsed(state, now),
    segmentStartedAt: null,
    endedAt: now,
  };
}
