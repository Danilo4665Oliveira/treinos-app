import type { RunSessionSummary, StoredRun } from '../types';
import { parseRunHistory, serializeRunHistory, sortRunsNewestFirst } from './serialization';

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

  // Escritas em fila: salvar e apagar ao mesmo tempo não perdem atualizações.
  let queue: Promise<unknown> = Promise.resolve();
  const update = <T>(fn: (runs: StoredRun[]) => { runs: StoredRun[]; result: T }): Promise<T> => {
    const next = queue.then(async () => {
      const { runs, result } = fn(await read());
      await kv.setItem(key, serializeRunHistory(runs));
      return result;
    });
    queue = next.catch(() => {});
    return next;
  };

  return {
    save(session) {
      return update((runs) => {
        const ids = new Set(runs.map((r) => r.id));
        let id = newId(session.startedAt);
        while (ids.has(id)) id = newId(session.startedAt);
        const stored: StoredRun = { ...session, id };
        return { runs: sortRunsNewestFirst([stored, ...runs]).slice(0, MAX_STORED_RUNS), result: stored };
      });
    },
    async list() {
      await queue;
      return read();
    },
    async get(id) {
      await queue;
      return (await read()).find((r) => r.id === id) ?? null;
    },
    remove(id) {
      return update((runs) => ({ runs: runs.filter((r) => r.id !== id), result: undefined }));
    },
  };
}
