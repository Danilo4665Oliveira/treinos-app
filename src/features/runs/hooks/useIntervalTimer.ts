import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  createIntervalTimer,
  getSnapshot,
  pause as pauseTimer,
  remainingSecondsCeil,
  resume as resumeTimer,
  skipPhase as skipTimerPhase,
  start as startTimer,
  stop as stopTimer,
  tick,
  type IntervalTimerSnapshot,
  type IntervalTimerState,
} from '../engine/intervalTimer';
import type { Phase } from '../types';
import { useNow } from './useNow';

export const COUNTDOWN_WARNING_SECONDS = 3;

export interface IntervalTimerEvents {
  /** Disparado ao entrar numa nova fase (automática ou pulada). */
  onPhaseChange?: (phase: Phase, index: number) => void;
  /** Disparado uma vez para cada um dos últimos N segundos da fase (3, 2, 1). */
  onCountdown?: (secondsLeft: number) => void;
  /** Disparado quando todas as fases terminam. */
  onFinish?: (state: IntervalTimerState) => void;
}

export interface UseIntervalTimer extends IntervalTimerSnapshot {
  state: IntervalTimerState;
  start: () => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  skipPhase: () => void;
}

/**
 * Hook React que conecta o motor puro (`engine/intervalTimer`) à UI.
 * Mantém o estado, gera eventos (troca de fase, contagem regressiva, fim) e
 * recalcula tudo pelo timestamp — inclusive ao voltar do background.
 */
export function useIntervalTimer(phases: readonly Phase[], events: IntervalTimerEvents = {}): UseIntervalTimer {
  const [state, setState] = useState(() => createIntervalTimer(phases));
  // A cada tick do relógio, avança o estado (troca de fase / término) pelo timestamp.
  const advance = useCallback((t: number) => setState((s) => tick(s, t)), []);
  const now = useNow(state.status === 'running', 200, advance);

  const eventsRef = useRef(events);
  useEffect(() => {
    eventsRef.current = events;
  });
  const lastPhaseIndex = useRef(state.phaseIndex);
  const lastCountdown = useRef<string | null>(null);
  const finishedNotified = useRef(false);

  const snapshot = useMemo(() => getSnapshot(state, now), [state, now]);

  // Eventos de transição.
  useEffect(() => {
    if (state.phaseIndex !== lastPhaseIndex.current) {
      lastPhaseIndex.current = state.phaseIndex;
      const phase = state.phases[state.phaseIndex];
      if (phase && state.status !== 'finished') eventsRef.current.onPhaseChange?.(phase, state.phaseIndex);
    }
    if (state.status === 'finished' && !finishedNotified.current) {
      finishedNotified.current = true;
      eventsRef.current.onFinish?.(state);
    }
  }, [state]);

  // Aviso dos últimos segundos de cada fase (uma vez por segundo/fase).
  useEffect(() => {
    if (snapshot.status !== 'running') return;
    const secondsLeft = remainingSecondsCeil(snapshot.phaseRemainingMs);
    if (secondsLeft < 1 || secondsLeft > COUNTDOWN_WARNING_SECONDS) return;
    const key = `${snapshot.phaseIndex}:${secondsLeft}`;
    if (lastCountdown.current === key) return;
    lastCountdown.current = key;
    eventsRef.current.onCountdown?.(secondsLeft);
  }, [snapshot.status, snapshot.phaseIndex, snapshot.phaseRemainingMs]);

  const start = useCallback(() => {
    setState((s) => startTimer(s, Date.now()));
    const first = phases[0];
    if (first) eventsRef.current.onPhaseChange?.(first, 0);
  }, [phases]);
  const pause = useCallback(() => setState((s) => pauseTimer(s, Date.now())), []);
  const resume = useCallback(() => setState((s) => resumeTimer(s, Date.now())), []);
  const stop = useCallback(() => setState((s) => stopTimer(s, Date.now())), []);
  const skipPhase = useCallback(() => setState((s) => skipTimerPhase(s, Date.now())), []);

  return { ...snapshot, state, start, pause, resume, stop, skipPhase };
}
