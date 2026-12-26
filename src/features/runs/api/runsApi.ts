import { ApiError, apiRequest } from '@/services/api';
import { ApiParseError } from '@/services/parse';

import { isStoredRun } from '../history/serialization';
import type { RunSessionSummary, StoredRun } from '../types';

/**
 * Corridas na API (`/runs`). O `RunSession` da API espelha o `StoredRun` do app; as diferenças são só:
 * - o id é gerado pela API (uuid) e não vai no corpo do POST;
 * - `ownerId` é só do app (não vai à API);
 * - contagens e tempos precisam ser inteiros (`z.int32()`), então são arredondados no envio.
 */

/** Corpo de `POST /runs` a partir de uma corrida local. */
export function toCreateRunBody(run: RunSessionSummary): RunSessionSummary {
  const body: RunSessionSummary = {
    type: run.type,
    startedAt: run.startedAt,
    endedAt: run.endedAt,
    totalElapsedMs: Math.max(0, Math.round(run.totalElapsedMs)),
    completed: run.completed,
  };
  if (run.distanceKm !== undefined) body.distanceKm = run.distanceKm;
  if (run.cycleConfig) {
    const c = run.cycleConfig;
    body.cycleConfig = {
      cycles: Math.max(1, Math.round(c.cycles)),
      runSeconds: Math.round(c.runSeconds),
      walkSeconds: Math.round(c.walkSeconds),
      warmupSeconds: Math.round(c.warmupSeconds),
      cooldownSeconds: Math.round(c.cooldownSeconds),
    };
  }
  if (run.completedCycles !== undefined) body.completedCycles = Math.round(run.completedCycles);
  if (run.heartRate) {
    body.heartRate = {
      avgBpm: Math.round(run.heartRate.avgBpm),
      maxBpm: Math.round(run.heartRate.maxBpm),
      timeInZoneMs: { ...run.heartRate.timeInZoneMs },
    };
  }
  if (run.gps) {
    body.gps = { distanceKm: run.gps.distanceKm, avgPaceSecPerKm: run.gps.avgPaceSecPerKm };
    if (run.gps.route && run.gps.route.length > 0) body.gps.route = run.gps.route;
  }
  return body;
}

/** `RunSession` da API → `StoredRun` (valida com as mesmas regras do histórico local). */
export function parseRemoteRun(v: unknown, path = 'corrida'): StoredRun {
  if (!isStoredRun(v)) throw new ApiParseError(path, 'uma corrida válida');
  const run: StoredRun = { ...v };
  delete run.ownerId;
  return run;
}

export function parseRemoteRunList(v: unknown): StoredRun[] {
  if (!Array.isArray(v)) throw new ApiParseError('corridas', 'uma lista');
  return v.map((r, i) => parseRemoteRun(r, `corridas[${i}]`));
}

const runPath = (id: string) => `/runs/${encodeURIComponent(id)}`;

export const runsApi = {
  /** `POST /runs` → corrida criada (com o trajeto). */
  async create(run: RunSessionSummary): Promise<StoredRun> {
    const { data } = await apiRequest('/runs', { method: 'POST', body: toCreateRunBody(run), timeoutMs: 30_000 });
    return parseRemoteRun(data);
  },
  /** `GET /runs` → mais recentes primeiro, sem `gps.route`. */
  async list(): Promise<StoredRun[]> {
    const { data } = await apiRequest('/runs');
    return parseRemoteRunList(data);
  },
  /** `GET /runs/:id` → com o trajeto; `null` se não existir na conta. */
  async get(id: string): Promise<StoredRun | null> {
    try {
      const { data } = await apiRequest(runPath(id));
      return parseRemoteRun(data);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  },
  /** `DELETE /runs/:id` (204). Já apagada (404) conta como sucesso. */
  async remove(id: string): Promise<void> {
    try {
      await apiRequest(runPath(id), { method: 'DELETE' });
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return;
      throw e;
    }
  },
};

export type RunsApi = typeof runsApi;
