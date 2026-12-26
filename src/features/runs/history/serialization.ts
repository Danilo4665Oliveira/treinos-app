import type { StoredRun } from '../types';

/**
 * Serialização do histórico local de corridas.
 * O envelope versionado permite migrar o formato no futuro; entradas
 * corrompidas ou incompletas são descartadas sem derrubar o histórico inteiro.
 */
export const RUN_HISTORY_VERSION = 1;

interface RunHistoryEnvelope {
  version: typeof RUN_HISTORY_VERSION;
  runs: StoredRun[];
}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isNonNeg = (v: unknown): v is number => isNum(v) && v >= 0;
const isDate = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const optional = (v: unknown, check: (x: unknown) => boolean) => v === undefined || check(v);

function isHeartRate(v: unknown): boolean {
  if (!isObj(v) || !isNonNeg(v.avgBpm) || !isNonNeg(v.maxBpm) || !isObj(v.timeInZoneMs)) return false;
  const zones = v.timeInZoneMs;
  return [0, 1, 2, 3, 4, 5].every((z) => isNonNeg(zones[z]));
}

const isLatLngPair = (p: unknown): boolean =>
  Array.isArray(p) && p.length === 2 && isNum(p[0]) && Math.abs(p[0]) <= 90 && isNum(p[1]) && Math.abs(p[1]) <= 180;

export function isRoute(v: unknown): v is [number, number][][] {
  return Array.isArray(v) && v.every((s) => Array.isArray(s) && s.every(isLatLngPair));
}

function isGps(v: unknown): boolean {
  return (
    isObj(v) &&
    isNonNeg(v.distanceKm) &&
    (v.avgPaceSecPerKm === null || isNonNeg(v.avgPaceSecPerKm)) &&
    optional(v.route, isRoute)
  );
}

function isCycleConfig(v: unknown): boolean {
  return (
    isObj(v) && ['cycles', 'runSeconds', 'walkSeconds', 'warmupSeconds', 'cooldownSeconds'].every((k) => isNonNeg(v[k]))
  );
}

export function isStoredRun(v: unknown): v is StoredRun {
  return (
    isObj(v) &&
    typeof v.id === 'string' &&
    v.id.length > 0 &&
    optional(v.ownerId, (o) => typeof o === 'string' && o.length > 0) &&
    optional(v.pendingFor, (o) => typeof o === 'string' && o.length > 0) &&
    (v.type === 'distance' || v.type === 'cycles') &&
    isDate(v.startedAt) &&
    isDate(v.endedAt) &&
    isNonNeg(v.totalElapsedMs) &&
    typeof v.completed === 'boolean' &&
    optional(v.distanceKm, isNonNeg) &&
    optional(v.completedCycles, isNonNeg) &&
    optional(v.cycleConfig, isCycleConfig) &&
    optional(v.heartRate, isHeartRate) &&
    optional(v.gps, isGps)
  );
}

export function sortRunsNewestFirst(runs: readonly StoredRun[]): StoredRun[] {
  return [...runs].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
}

export function serializeRunHistory(runs: readonly StoredRun[]): string {
  const envelope: RunHistoryEnvelope = { version: RUN_HISTORY_VERSION, runs: [...runs] };
  return JSON.stringify(envelope);
}

/** Lê o histórico salvo; JSON inválido ou versão desconhecida resultam em lista vazia. */
export function parseRunHistory(raw: string | null): StoredRun[] {
  if (raw === null) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!isObj(data) || data.version !== RUN_HISTORY_VERSION || !Array.isArray(data.runs)) return [];
  return sortRunsNewestFirst(data.runs.filter(isStoredRun));
}
