import type { HrSummary } from '../heartRate/engine/hrStats';

/** Tipos de fase de um treino intervalado. */
export type PhaseKind = 'warmup' | 'run' | 'walk' | 'cooldown';

export interface Phase {
  kind: PhaseKind;
  /** Duração da fase em milissegundos (sempre > 0). */
  durationMs: number;
  /** Número do ciclo (1..N) para fases de corrida/caminhada; ausente em aquecimento/desaquecimento. */
  cycle?: number;
}

/** Configuração de uma corrida por ciclos (tempos em segundos). */
export interface CycleRunConfig {
  cycles: number;
  runSeconds: number;
  walkSeconds: number;
  warmupSeconds: number;
  cooldownSeconds: number;
}

/** Configuração de uma corrida por distância. */
export interface DistanceRunConfig {
  distanceKm: number;
}

export type RunType = 'distance' | 'cycles';

/**
 * Resumo de uma sessão de corrida concluída.
 * Formato pensado para ser enviado à API no futuro (POST /runs, por exemplo).
 */
export interface RunSessionSummary {
  type: RunType;
  startedAt: string;
  endedAt: string;
  totalElapsedMs: number;
  /** Se a sessão foi concluída por completo ou interrompida pelo usuário. */
  completed: boolean;
  distanceKm?: number;
  cycleConfig?: CycleRunConfig;
  completedCycles?: number;
  /** Presente só quando havia cinta conectada. */
  heartRate?: HrSummary;
}
