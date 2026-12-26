import type { RunSessionSummary, StoredRun } from '../types';
import { isRoute, parseRunHistory, serializeRunHistory, sortRunsNewestFirst } from './serialization';

/** Persistência das sessões de corrida no aparelho (cache local e fila de envio para a API). */
export interface RunRepository {
  save(session: RunSessionSummary & Pick<StoredRun, 'pendingFor'>): Promise<StoredRun>;
  /** Mais recentes primeiro. */
  list(): Promise<StoredRun[]>;
  get(id: string): Promise<StoredRun | null>;
  remove(id: string): Promise<void>;
  /** Insere ou substitui pelo id. Sem `gps.route`, mantém o trajeto já guardado para o id. */
  put(runs: readonly StoredRun[]): Promise<void>;
  /** Troca o id de uma corrida (ex.: id local → uuid da API), levando o trajeto junto. */
  rekey(oldId: string, run: StoredRun): Promise<void>;
  removeMany(ids: readonly string[]): Promise<void>;
}

/** Subconjunto do AsyncStorage usado pelo repositório (facilita testes). */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const RUN_HISTORY_KEY = 'fitai.runs.v1';
export const MAX_STORED_RUNS = 500;

/**
 * Ordena e aplica o limite. Corridas já salvas na conta saem primeiro (a API tem a cópia);
 * as que só existem no aparelho só são descartadas se elas sozinhas passarem do limite.
 */
function capRuns(runs: readonly StoredRun[]): StoredRun[] {
  const sorted = sortRunsNewestFirst([...runs]);
  let excess = sorted.length - MAX_STORED_RUNS;
  if (excess <= 0) return sorted;
  const drop = new Set<StoredRun>();
  for (let i = sorted.length - 1; i >= 0 && excess > 0; i--) {
    const run = sorted[i];
    if (run?.ownerId) {
      drop.add(run);
      excess--;
    }
  }
  const kept = sorted.filter((r) => !drop.has(r));
  return kept.slice(0, MAX_STORED_RUNS);
}

export function createRunId(startedAt: string, random: () => number = Math.random): string {
  const time = Date.parse(startedAt);
  const prefix = Number.isNaN(time) ? Date.now() : time;
  return `${prefix.toString(36)}-${Math.floor(random() * 36 ** 6)
    .toString(36)
    .padStart(6, '0')}`;
}

export function createLocalRunRepository(
  kv: KeyValueStore,
  { key = RUN_HISTORY_KEY, newId = createRunId }: { key?: string; newId?: (startedAt: string) => string } = {},
): RunRepository {
  const read = async () => parseRunHistory(await kv.getItem(key));
  // O trajeto fica numa chave própria por corrida: a lista continua pequena
  // (no Android cada valor do AsyncStorage precisa caber em ~2 MB para ser lido).
  const routeKey = (id: string) => `${key}.route.${id}`;
  const readRoute = async (id: string) => {
    try {
      const route: unknown = JSON.parse((await kv.getItem(routeKey(id))) ?? 'null');
      return isRoute(route) ? route : null;
    } catch {
      return null;
    }
  };

  // Escritas em fila: salvar e apagar ao mesmo tempo não perdem atualizações.
  let queue: Promise<unknown> = Promise.resolve();
  const update = <T>(
    fn: (runs: StoredRun[]) => Promise<{ runs: StoredRun[]; result: T }> | { runs: StoredRun[]; result: T },
  ): Promise<T> => {
    const next = queue.then(async () => {
      const before = await read();
      const { runs, result } = await fn(before);
      await kv.setItem(key, serializeRunHistory(runs));
      const kept = new Set(runs.map((r) => r.id));
      await Promise.all(
        before.filter((r) => !kept.has(r.id)).map((r) => kv.removeItem(routeKey(r.id)).catch(() => {})),
      );
      return result;
    });
    queue = next.catch(() => {});
    return next;
  };

  /** Grava o trajeto na chave própria e devolve a corrida sem ele (formato da lista). */
  const storeRoute = async (run: StoredRun): Promise<StoredRun> => {
    if (!run.gps?.route) return run;
    const { route, ...gps } = run.gps;
    if (route.length > 0) await kv.setItem(routeKey(run.id), JSON.stringify(route));
    return { ...run, gps };
  };

  return {
    save(session) {
      return update(async (runs) => {
        const ids = new Set(runs.map((r) => r.id));
        let id = newId(session.startedAt);
        while (ids.has(id)) id = newId(session.startedAt);
        const stored: StoredRun = { ...session, id };
        const listed = await storeRoute(stored);
        return { runs: capRuns([listed, ...runs]), result: stored };
      });
    },
    async list() {
      await queue;
      return read();
    },
    async get(id) {
      await queue;
      const run = (await read()).find((r) => r.id === id);
      if (!run) return null;
      const route = run.gps && !run.gps.route ? await readRoute(id) : null;
      return route && run.gps ? { ...run, gps: { ...run.gps, route } } : run;
    },
    remove(id) {
      return update((runs) => ({ runs: runs.filter((r) => r.id !== id), result: undefined }));
    },
    put(incoming) {
      return update(async (runs) => {
        const byId = new Map(runs.map((r) => [r.id, r]));
        for (const run of incoming) byId.set(run.id, await storeRoute(run));
        return { runs: capRuns([...byId.values()]), result: undefined };
      });
    },
    rekey(oldId, run) {
      return update(async (runs) => {
        let withRoute = run;
        if (run.gps && !run.gps.route) {
          const route = await readRoute(oldId);
          if (route) withRoute = { ...run, gps: { ...run.gps, route } };
        }
        const listed = await storeRoute(withRoute);
        const rest = runs.filter((r) => r.id !== oldId && r.id !== run.id);
        return { runs: capRuns([listed, ...rest]), result: undefined };
      });
    },
    removeMany(ids) {
      const drop = new Set(ids);
      return update((runs) => ({ runs: runs.filter((r) => !drop.has(r.id)), result: undefined }));
    },
  };
}
