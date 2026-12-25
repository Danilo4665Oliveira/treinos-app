import type { HrZoneId } from './zones';

/** Zona 0 = abaixo da Z1. */
export type HrZoneKey = HrZoneId | 0;

/**
 * Acumulador puro das estatísticas de FC de uma corrida.
 *
 * O intervalo entre duas leituras é creditado à zona da leitura anterior,
 * desde que ambas tenham ocorrido com o treino em andamento (não pausado).
 * Intervalos maiores que `MAX_SAMPLE_GAP_MS` (cinta desconectada, por exemplo)
 * são limitados para não inflar o tempo de uma zona.
 */
export const MAX_SAMPLE_GAP_MS = 5_000;

export interface HrStats {
  samples: number;
  sumBpm: number;
  maxBpm: number | null;
  timeInZoneMs: Record<HrZoneKey, number>;
  last: { at: number; zone: HrZoneKey | null; counting: boolean } | null;
}

export interface HrSample {
  bpm: number;
  at: number;
  /** Se o treino estava em andamento no momento da leitura. */
  counting: boolean;
  /** Zona da leitura, ou null se o perfil de FC não estiver configurado. */
  zone: HrZoneKey | null;
}

export function createHrStats(): HrStats {
  return { samples: 0, sumBpm: 0, maxBpm: null, timeInZoneMs: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, last: null };
}

export function addHrSample(stats: HrStats, sample: HrSample): HrStats {
  if (!Number.isFinite(sample.bpm) || sample.bpm <= 0) return stats;
  if (stats.last && sample.at < stats.last.at) return stats;

  let timeInZoneMs = stats.timeInZoneMs;
  const prev = stats.last;
  if (prev && prev.counting && sample.counting && prev.zone !== null) {
    const dt = Math.min(sample.at - prev.at, MAX_SAMPLE_GAP_MS);
    timeInZoneMs = { ...timeInZoneMs, [prev.zone]: timeInZoneMs[prev.zone] + dt };
  }

  const last = { at: sample.at, zone: sample.zone, counting: sample.counting };
  if (!sample.counting) return { ...stats, timeInZoneMs, last };
  return {
    samples: stats.samples + 1,
    sumBpm: stats.sumBpm + sample.bpm,
    maxBpm: stats.maxBpm === null ? sample.bpm : Math.max(stats.maxBpm, sample.bpm),
    timeInZoneMs,
    last,
  };
}

/**
 * Marca a pausa do treino em `at`: credita o trecho desde a última leitura até a pausa
 * e impede que a próxima leitura (após retomar) credite o tempo pausado.
 */
export function pauseHrStats(stats: HrStats, at: number): HrStats {
  const prev = stats.last;
  if (!prev || !prev.counting || at < prev.at) return stats;
  let timeInZoneMs = stats.timeInZoneMs;
  if (prev.zone !== null) {
    const dt = Math.min(at - prev.at, MAX_SAMPLE_GAP_MS);
    timeInZoneMs = { ...timeInZoneMs, [prev.zone]: timeInZoneMs[prev.zone] + dt };
  }
  return { ...stats, timeInZoneMs, last: { ...prev, at, counting: false } };
}

export interface HrSummary {
  avgBpm: number;
  maxBpm: number;
  timeInZoneMs: Record<HrZoneKey, number>;
}

/** Resumo final; null se nenhuma leitura foi registrada com o treino em andamento. */
export function summarizeHrStats(stats: HrStats): HrSummary | null {
  if (stats.samples === 0 || stats.maxBpm === null) return null;
  return {
    avgBpm: Math.round(stats.sumBpm / stats.samples),
    maxBpm: stats.maxBpm,
    timeInZoneMs: stats.timeInZoneMs,
  };
}
