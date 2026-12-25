/**
 * Zonas de frequência cardíaca (módulo puro, sem React).
 *
 * Para ajustar o esquema basta editar `HR_ZONES` (percentuais, rótulos e cores).
 * Os percentuais são da FCmax ou, se a FC de repouso for informada, da
 * FC de reserva (método de Karvonen): alvo = repouso + % × (FCmax − repouso).
 */

export type HrZoneId = 1 | 2 | 3 | 4 | 5;

export interface HrZoneDef {
  id: HrZoneId;
  /** Rótulo curto, ex.: "Z3". */
  label: string;
  /** Nome descritivo, ex.: "Moderada". */
  name: string;
  /** Limite inferior (inclusivo) como fração de 0 a 1. */
  minPct: number;
  /** Limite superior (exclusivo, exceto na última zona) como fração de 0 a 1. */
  maxPct: number;
  color: string;
}

export const HR_ZONES: readonly HrZoneDef[] = [
  { id: 1, label: 'Z1', name: 'Muito leve', minPct: 0.5, maxPct: 0.6, color: '#8E9BB0' },
  { id: 2, label: 'Z2', name: 'Leve', minPct: 0.6, maxPct: 0.7, color: '#3DB8FF' },
  { id: 3, label: 'Z3', name: 'Moderada', minPct: 0.7, maxPct: 0.8, color: '#C6FF3D' },
  { id: 4, label: 'Z4', name: 'Forte', minPct: 0.8, maxPct: 0.9, color: '#FFB23D' },
  { id: 5, label: 'Z5', name: 'Máxima', minPct: 0.9, maxPct: 1, color: '#FF5A5F' },
];

/** Perfil de FC do usuário. Campos nulos = não informados. */
export interface HrProfile {
  age: number | null;
  /** FCmax informada diretamente (tem prioridade sobre a estimativa por idade). */
  maxHr: number | null;
  restingHr: number | null;
}

export const EMPTY_HR_PROFILE: HrProfile = { age: null, maxHr: null, restingHr: null };

export const HR_LIMITS = {
  age: { min: 10, max: 100 },
  maxHr: { min: 100, max: 240 },
  restingHr: { min: 30, max: 120 },
} as const;

/** Parâmetros efetivos usados no cálculo das zonas. */
export interface HrSettings {
  maxHr: number;
  /** Só é definida quando válida (menor que a FCmax). */
  restingHr: number | null;
  /** De onde veio a FCmax. */
  source: 'manual' | 'age';
}

export function estimateMaxHr(age: number): number {
  return Math.round(220 - age);
}

function inRange(value: number | null, { min, max }: { min: number; max: number }): value is number {
  return value !== null && Number.isFinite(value) && value >= min && value <= max;
}

/** Resolve a FCmax (manual > 220 − idade). Retorna null se não houver dados suficientes. */
export function resolveHrSettings(profile: HrProfile): HrSettings | null {
  let maxHr: number;
  let source: HrSettings['source'];
  if (inRange(profile.maxHr, HR_LIMITS.maxHr)) {
    maxHr = Math.round(profile.maxHr);
    source = 'manual';
  } else if (inRange(profile.age, HR_LIMITS.age)) {
    maxHr = estimateMaxHr(profile.age);
    source = 'age';
  } else {
    return null;
  }
  const restingHr =
    inRange(profile.restingHr, HR_LIMITS.restingHr) && profile.restingHr < maxHr ? Math.round(profile.restingHr) : null;
  return { maxHr, restingHr, source };
}

/** Intensidade relativa (fração) de um BPM: % da FCmax ou % da FC de reserva. */
export function intensityOf(bpm: number, settings: HrSettings): number {
  if (settings.restingHr !== null) {
    return (bpm - settings.restingHr) / (settings.maxHr - settings.restingHr);
  }
  return bpm / settings.maxHr;
}

/** Zona de um BPM. Abaixo da Z1 retorna null; acima de 100% conta como a última zona. */
export function zoneForBpm(bpm: number, settings: HrSettings, zones: readonly HrZoneDef[] = HR_ZONES): HrZoneDef | null {
  const pct = intensityOf(bpm, settings);
  const last = zones[zones.length - 1];
  if (last && pct >= last.minPct) return last;
  return zones.find((z) => pct >= z.minPct && pct < z.maxPct) ?? null;
}

/** Menor BPM inteiro cuja intensidade é >= pct (mesmo critério de `zoneForBpm`). */
function firstBpmAtOrAbove(pct: number, settings: HrSettings): number {
  const rest = settings.restingHr ?? 0;
  let bpm = Math.ceil(rest + pct * (settings.maxHr - rest));
  while (bpm > 0 && intensityOf(bpm - 1, settings) >= pct) bpm--;
  while (intensityOf(bpm, settings) < pct) bpm++;
  return bpm;
}

export interface HrZoneRange extends HrZoneDef {
  minBpm: number;
  maxBpm: number;
}

/** Faixas de BPM de cada zona para os parâmetros informados. */
export function zoneRanges(settings: HrSettings, zones: readonly HrZoneDef[] = HR_ZONES): HrZoneRange[] {
  return zones.map((z, i) => {
    const next = zones[i + 1];
    return {
      ...z,
      minBpm: firstBpmAtOrAbove(z.minPct, settings),
      maxBpm: next ? firstBpmAtOrAbove(next.minPct, settings) - 1 : settings.maxHr,
    };
  });
}
