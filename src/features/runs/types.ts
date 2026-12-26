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
 * Resumo de uma sessão de corrida concluída — mesmo formato do corpo de `POST /runs` da API.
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
  /** Presente só quando a corrida por distância foi rastreada por GPS. */
  gps?: GpsRunSummary;
}

export interface GpsRunSummary {
  /** Distância medida pelo GPS (km). */
  distanceKm: number;
  /** Ritmo médio em segundos por km; `null` se a distância medida for curta demais. */
  avgPaceSecPerKm: number | null;
  /** Trajeto simplificado: segmentos de pares [lat, lng] (quebrados nas pausas). */
  route?: [number, number][][];
}

/** Corrida salva no histórico local. */
export interface StoredRun extends RunSessionSummary {
  /** Id local (corrida ainda não enviada) ou o uuid da API (corrida sincronizada). */
  id: string;
  /** Conta (id do usuário) em que a corrida está salva na API; ausente = só no aparelho, aguardando envio. */
  ownerId?: string;
  /** Pendente feita com esta conta logada: só ela pode recebê-la (sem o campo = feita como visitante). */
  pendingFor?: string;
}
