import type { RunSessionSummary, StoredRun } from '../types';
import { isRoute, parseRunHistory, serializeRunHistory, sortRunsNewestFirst } from './serialization';

/**
 * Persistência das sessões de corrida.
 * A implementação local grava no aparelho; a interface já serve para uma
 * implementação via API quando o backend expuser as corridas.
 */
export interface RunRepository {
  save(session: RunSessionSummary): Promise<StoredRun>;
  /** Mais recentes primeiro. */
  list(): Promise<StoredRun[]>;
  get(id: string): Promise<StoredRun | null>;
  remove(id: string): Promise<void>;
}

/** Subconjunto do AsyncStorage usado pelo repositório (facilita testes). */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const RUN_HISTORY_KEY = 'fitai.runs.v1';
export const MAX_STORED_RUNS = 500;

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

  return {
    save(session) {
      return update(async (runs) => {
        const ids = new Set(runs.map((r) => r.id));
        let id = newId(session.startedAt);
        while (ids.has(id)) id = newId(session.startedAt);
        const stored: StoredRun = { ...session, id };
        let listed = stored;
        if (session.gps?.route) {
          const { route, ...gps } = session.gps;
          if (route.length > 0) await kv.setItem(routeKey(id), JSON.stringify(route));
          listed = { ...stored, gps };
        }
        return { runs: sortRunsNewestFirst([listed, ...runs]).slice(0, MAX_STORED_RUNS), result: stored };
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
  };
}
