import type { Phase } from '../types';

/**
 * Motor puro (sem React) do temporizador intervalado.
 *
 * Todo o cálculo é feito a partir de TIMESTAMPS (ex.: Date.now()), nunca
 * incrementando contadores a cada tick. Assim não há acúmulo de desvio (drift)
 * e, ao voltar do background, basta chamar `tick(state, Date.now())` para que
 * o estado seja recalculado — inclusive pulando várias fases se necessário.
 */

export type TimerStatus = 'idle' | 'running' | 'paused' | 'finished' | 'stopped';

export interface IntervalTimerState {
  phases: readonly Phase[];
  status: TimerStatus;
  phaseIndex: number;
  /** Tempo já acumulado na fase atual antes do segmento em execução (ms). */
  phaseOffsetMs: number;
  /** Timestamp em que o segmento atual (desde start/resume/troca de fase) começou. */
  segmentStartedAt: number | null;
  /** Soma do tempo efetivamente gasto nas fases anteriores (ms). */
  completedPhasesMs: number;
  /** Timestamp do primeiro start. */
  startedAt: number | null;
  /** Timestamp de término (natural ou parada manual). */
  endedAt: number | null;
}

export interface IntervalTimerSnapshot {
  status: TimerStatus;
  phaseIndex: number;
  phase: Phase | null;
  nextPhase: Phase | null;
  phaseElapsedMs: number;
  phaseRemainingMs: number;
  totalElapsedMs: number;
  /** Progresso da fase atual (0..1). */
  phaseProgress: number;
}

export function createIntervalTimer(phases: readonly Phase[]): IntervalTimerState {
  if (phases.length === 0) throw new Error('É necessário ao menos uma fase.');
  return {
    phases,
    status: 'idle',
    phaseIndex: 0,
    phaseOffsetMs: 0,
    segmentStartedAt: null,
    completedPhasesMs: 0,
    startedAt: null,
    endedAt: null,
  };
}

function currentPhaseElapsed(state: IntervalTimerState, now: number): number {
  if (state.status === 'running' && state.segmentStartedAt !== null) {
    return state.phaseOffsetMs + Math.max(0, now - state.segmentStartedAt);
  }
  return state.phaseOffsetMs;
}

/**
 * Avança o estado até `now`, trocando de fase quantas vezes for necessário.
 * O início virtual de cada nova fase é o fim exato da anterior, preservando a
 * precisão mesmo que o tick chegue atrasado.
 */
export function tick(state: IntervalTimerState, now: number): IntervalTimerState {
  if (state.status !== 'running' || state.segmentStartedAt === null) return state;

  let next = state;
  for (;;) {
    const phase = next.phases[next.phaseIndex];
    if (!phase || next.segmentStartedAt === null) return next;
    const phaseStart = next.segmentStartedAt - next.phaseOffsetMs;
    const phaseEnd = phaseStart + phase.durationMs;
    if (now < phaseEnd) return next;

    const completedPhasesMs = next.completedPhasesMs + phase.durationMs;
    if (next.phaseIndex >= next.phases.length - 1) {
      return {
        ...next,
        status: 'finished',
        phaseOffsetMs: phase.durationMs,
        segmentStartedAt: null,
        completedPhasesMs,
        endedAt: phaseEnd,
      };
    }
    next = {
      ...next,
      phaseIndex: next.phaseIndex + 1,
      phaseOffsetMs: 0,
      segmentStartedAt: phaseEnd,
      completedPhasesMs,
    };
  }
}

export function start(state: IntervalTimerState, now: number): IntervalTimerState {
  if (state.status !== 'idle') return state;
  return { ...state, status: 'running', segmentStartedAt: now, startedAt: now };
}

export function pause(state: IntervalTimerState, now: number): IntervalTimerState {
  const ticked = tick(state, now);
  if (ticked.status !== 'running') return ticked;
  return {
    ...ticked,
    status: 'paused',
    phaseOffsetMs: currentPhaseElapsed(ticked, now),
    segmentStartedAt: null,
  };
}

export function resume(state: IntervalTimerState, now: number): IntervalTimerState {
  if (state.status !== 'paused') return state;
  return { ...state, status: 'running', segmentStartedAt: now };
}

/** Encerra a fase atual imediatamente e passa para a próxima (ou finaliza). */
export function skipPhase(state: IntervalTimerState, now: number): IntervalTimerState {
  const ticked = tick(state, now);
  if (ticked.status !== 'running' && ticked.status !== 'paused') return ticked;
  // A fase que o usuário quis pular já terminou sozinha: não pula a seguinte.
  if (ticked.phaseIndex !== state.phaseIndex) return ticked;

  const completedPhasesMs = ticked.completedPhasesMs + currentPhaseElapsed(ticked, now);
  if (ticked.phaseIndex >= ticked.phases.length - 1) {
    return {
      ...ticked,
      status: 'finished',
      segmentStartedAt: null,
      phaseOffsetMs: 0,
      completedPhasesMs,
      endedAt: now,
    };
  }
  return {
    ...ticked,
    phaseIndex: ticked.phaseIndex + 1,
    phaseOffsetMs: 0,
    segmentStartedAt: ticked.status === 'running' ? now : null,
    completedPhasesMs,
  };
}

/** Interrompe o treino manualmente, congelando o tempo total decorrido. */
export function stop(state: IntervalTimerState, now: number): IntervalTimerState {
  const ticked = tick(state, now);
  if (ticked.status !== 'running' && ticked.status !== 'paused') return ticked;
  return {
    ...ticked,
    status: 'stopped',
    phaseOffsetMs: currentPhaseElapsed(ticked, now),
    segmentStartedAt: null,
    endedAt: now,
  };
}

/** Calcula os valores exibidos na UI para o instante `now` (não muta o estado). */
export function getSnapshot(state: IntervalTimerState, now: number): IntervalTimerSnapshot {
  const ticked = tick(state, now);
  const phase = ticked.phases[ticked.phaseIndex] ?? null;
  const nextPhase = ticked.phases[ticked.phaseIndex + 1] ?? null;
  const isEnded = ticked.status === 'finished' || ticked.status === 'stopped';
  const phaseElapsedMs = ticked.status === 'finished' ? 0 : currentPhaseElapsed(ticked, now);
  const duration = phase?.durationMs ?? 0;
  const phaseRemainingMs = ticked.status === 'finished' ? 0 : Math.max(0, duration - phaseElapsedMs);
  const totalElapsedMs =
    ticked.status === 'finished' ? ticked.completedPhasesMs : ticked.completedPhasesMs + phaseElapsedMs;

  return {
    status: ticked.status,
    phaseIndex: ticked.phaseIndex,
    phase,
    nextPhase: isEnded ? null : nextPhase,
    phaseElapsedMs,
    phaseRemainingMs,
    totalElapsedMs,
    phaseProgress: duration > 0 ? Math.min(1, phaseElapsedMs / duration) : 0,
  };
}

/** Segundos restantes arredondados para cima (o que o usuário vê no display). */
export function remainingSecondsCeil(remainingMs: number): number {
  return Math.ceil(remainingMs / 1000);
}
