import {
  createLocalRunRepository,
  createRunId,
  MAX_STORED_RUNS,
  RUN_HISTORY_KEY,
  type KeyValueStore,
} from '../history/runHistoryRepository';
import { isStoredRun, parseRunHistory, serializeRunHistory } from '../history/serialization';
import type { RunSessionSummary, StoredRun } from '../types';

const memoryStore = (initial: Record<string, string> = {}) => {
  const data = { ...initial };
  const kv: KeyValueStore & { data: Record<string, string> } = {
    data,
    async getItem(key) {
      return data[key] ?? null;
    },
    async setItem(key, value) {
      data[key] = value;
    },
    async removeItem(key) {
      delete data[key];
    },
  };
  return kv;
};

const session = (startedAt: string, extra: Partial<RunSessionSummary> = {}): RunSessionSummary => ({
  type: 'distance',
  startedAt,
  endedAt: new Date(Date.parse(startedAt) + 1_800_000).toISOString(),
  totalElapsedMs: 1_800_000,
  completed: true,
  distanceKm: 5,
  ...extra,
});

const fullRun: StoredRun = {
  id: 'abc',
  ...session('2026-12-20T10:00:00.000Z'),
  gps: {
    distanceKm: 5.012,
    avgPaceSecPerKm: 359.2,
    route: [
      [
        [-23.55, -46.63],
        [-23.551, -46.631],
      ],
    ],
  },
  heartRate: { avgBpm: 152, maxBpm: 181, timeInZoneMs: { 0: 0, 1: 1000, 2: 2000, 3: 3000, 4: 4000, 5: 500 } },
};

describe('serialização do histórico', () => {
  it('ida e volta preserva todos os campos (GPS e FC inclusos)', () => {
    const cycles: StoredRun = {
      id: 'c1',
      ...session('2026-12-21T10:00:00.000Z', {
        type: 'cycles',
        distanceKm: undefined,
        completed: false,
        cycleConfig: { cycles: 6, runSeconds: 60, walkSeconds: 90, warmupSeconds: 300, cooldownSeconds: 0 },
        completedCycles: 4,
      }),
    };
    const parsed = parseRunHistory(serializeRunHistory([fullRun, cycles]));
    expect(parsed).toEqual([JSON.parse(JSON.stringify(cycles)), fullRun]);
  });

  it('JSON inválido, versão desconhecida ou formato errado → lista vazia', () => {
    expect(parseRunHistory(null)).toEqual([]);
    expect(parseRunHistory('{oops')).toEqual([]);
    expect(parseRunHistory(JSON.stringify({ version: 99, runs: [fullRun] }))).toEqual([]);
    expect(parseRunHistory(JSON.stringify([fullRun]))).toEqual([]);
  });

  it('descarta só as entradas inválidas', () => {
    const raw = JSON.stringify({
      version: 1,
      runs: [fullRun, { ...fullRun, id: '' }, { ...fullRun, id: 'x', type: 'bike' }, { id: 'y' }],
    });
    expect(parseRunHistory(raw)).toEqual([fullRun]);
  });

  it('valida campos opcionais', () => {
    expect(isStoredRun(fullRun)).toBe(true);
    expect(isStoredRun({ ...fullRun, gps: { distanceKm: 1, avgPaceSecPerKm: null } })).toBe(true);
    expect(isStoredRun({ ...fullRun, gps: { distanceKm: 'x' } })).toBe(false);
    expect(isStoredRun({ ...fullRun, gps: { distanceKm: 1, avgPaceSecPerKm: null, route: [] } })).toBe(true);
    expect(isStoredRun({ ...fullRun, gps: { distanceKm: 1, avgPaceSecPerKm: null, route: [[[91, 0]]] } })).toBe(false);
    expect(isStoredRun({ ...fullRun, gps: { distanceKm: 1, avgPaceSecPerKm: null, route: [[[1]]] } })).toBe(false);
    expect(isStoredRun({ ...fullRun, gps: { distanceKm: 1, avgPaceSecPerKm: null, route: 'x' } })).toBe(false);
    expect(isStoredRun({ ...fullRun, heartRate: { avgBpm: 150, maxBpm: 170, timeInZoneMs: {} } })).toBe(false);
    expect(isStoredRun({ ...fullRun, startedAt: 'ontem' })).toBe(false);
    expect(isStoredRun({ ...fullRun, totalElapsedMs: -1 })).toBe(false);
  });

  it('ownerId é opcional e, se presente, texto não vazio', () => {
    expect(isStoredRun({ ...fullRun, ownerId: 'u1' })).toBe(true);
    expect(isStoredRun({ ...fullRun, ownerId: '' })).toBe(false);
    expect(isStoredRun({ ...fullRun, ownerId: 1 })).toBe(false);
  });

  it('ordena do mais recente para o mais antigo', () => {
    const older = { ...fullRun, id: 'old', startedAt: '2026-01-01T00:00:00.000Z' };
    expect(parseRunHistory(serializeRunHistory([older, fullRun])).map((r) => r.id)).toEqual(['abc', 'old']);
  });
});

describe('repositório local', () => {
  it('salva, lista (mais recentes primeiro), busca e apaga', async () => {
    const kv = memoryStore();
    const repo = createLocalRunRepository(kv);
    const a = await repo.save(session('2026-12-20T10:00:00.000Z'));
    const b = await repo.save(session('2026-12-22T10:00:00.000Z', { type: 'cycles' }));
    expect(a.id).not.toBe(b.id);
    expect((await repo.list()).map((r) => r.id)).toEqual([b.id, a.id]);
    expect(await repo.get(a.id)).toEqual(a);
    expect(await repo.get('nao-existe')).toBeNull();

    await repo.remove(a.id);
    expect((await repo.list()).map((r) => r.id)).toEqual([b.id]);
    expect(kv.data[RUN_HISTORY_KEY]).toBeDefined();
  });

  it('guarda o trajeto numa chave própria, devolve no detalhe e apaga junto', async () => {
    const kv = memoryStore();
    const repo = createLocalRunRepository(kv);
    const saved = await repo.save(session('2026-12-20T10:00:00.000Z', { gps: fullRun.gps }));
    const routeKey = `${RUN_HISTORY_KEY}.route.${saved.id}`;
    expect(kv.data[RUN_HISTORY_KEY]).not.toContain('route');
    expect(JSON.parse(kv.data[routeKey]!)).toEqual(fullRun.gps!.route);
    expect((await repo.list())[0]?.gps?.route).toBeUndefined();
    expect(await repo.get(saved.id)).toEqual(saved);

    kv.data[routeKey] = '{corrompido';
    expect((await repo.get(saved.id))?.gps).toEqual({ distanceKm: 5.012, avgPaceSecPerKm: 359.2 });

    await repo.remove(saved.id);
    expect(kv.data[routeKey]).toBeUndefined();
  });

  it('put insere/substitui pelo id e mantém o trajeto já guardado', async () => {
    const kv = memoryStore();
    const repo = createLocalRunRepository(kv);
    await repo.put([{ ...fullRun, id: 'r1', ownerId: 'u1' }]);
    expect(JSON.parse(kv.data[`${RUN_HISTORY_KEY}.route.r1`]!)).toEqual(fullRun.gps!.route);
    // lista da API vem sem trajeto: atualiza os dados sem perder o trajeto em cache
    await repo.put([
      { ...fullRun, id: 'r1', ownerId: 'u1', completed: false, gps: { distanceKm: 5.012, avgPaceSecPerKm: 359.2 } },
    ]);
    expect(await repo.list()).toHaveLength(1);
    expect(await repo.get('r1')).toEqual({ ...fullRun, id: 'r1', ownerId: 'u1', completed: false });
  });

  it('rekey troca o id e leva o trajeto; removeMany apaga vários', async () => {
    const kv = memoryStore();
    const repo = createLocalRunRepository(kv);
    const saved = await repo.save(session('2026-12-20T10:00:00.000Z', { gps: fullRun.gps }));
    const gps = { distanceKm: 5.012, avgPaceSecPerKm: 359.2 };
    await repo.rekey(saved.id, { ...saved, gps, id: 'uuid-1', ownerId: 'u1' });
    expect(await repo.get(saved.id)).toBeNull();
    expect(await repo.get('uuid-1')).toEqual({ ...saved, id: 'uuid-1', ownerId: 'u1' });
    expect(kv.data[`${RUN_HISTORY_KEY}.route.${saved.id}`]).toBeUndefined();

    await repo.save(session('2026-12-21T10:00:00.000Z'));
    await repo.removeMany(['uuid-1']);
    expect((await repo.list()).map((r) => r.ownerId)).toEqual([undefined]);
    expect(kv.data[`${RUN_HISTORY_KEY}.route.uuid-1`]).toBeUndefined();
  });

  it('persiste entre instâncias (reabrir o app)', async () => {
    const kv = memoryStore();
    const saved = await createLocalRunRepository(kv).save(session('2026-12-20T10:00:00.000Z'));
    expect(await createLocalRunRepository(kv).list()).toEqual([saved]);
  });

  it('operações simultâneas não perdem atualizações', async () => {
    const repo = createLocalRunRepository(memoryStore());
    const first = await repo.save(session('2026-12-01T10:00:00.000Z'));
    await Promise.all([
      repo.save(session('2026-12-02T10:00:00.000Z')),
      repo.save(session('2026-12-03T10:00:00.000Z')),
      repo.remove(first.id),
    ]);
    const runs = await repo.list();
    expect(runs).toHaveLength(2);
    expect(runs.some((r) => r.id === first.id)).toBe(false);
  });

  it('gera outro id se houver colisão', async () => {
    const ids = ['dup', 'dup', 'novo'];
    const repo = createLocalRunRepository(memoryStore(), { newId: () => ids.shift()! });
    await repo.save(session('2026-12-01T10:00:00.000Z'));
    const second = await repo.save(session('2026-12-02T10:00:00.000Z'));
    expect(second.id).toBe('novo');
  });

  it(`mantém no máximo ${MAX_STORED_RUNS} corridas, descartando as mais antigas`, async () => {
    const base = Date.parse('2025-01-01T00:00:00.000Z');
    const existing: StoredRun[] = Array.from({ length: MAX_STORED_RUNS }, (_, i) => ({
      id: `r${i}`,
      ...session(new Date(base + i * 86_400_000).toISOString()),
    }));
    const kv = memoryStore({ [RUN_HISTORY_KEY]: serializeRunHistory(existing), [`${RUN_HISTORY_KEY}.route.r0`]: '[]' });
    const repo = createLocalRunRepository(kv);
    const latest = await repo.save(session('2030-01-01T00:00:00.000Z'));
    expect(kv.data[`${RUN_HISTORY_KEY}.route.r0`]).toBeUndefined();
    const runs = await repo.list();
    expect(runs).toHaveLength(MAX_STORED_RUNS);
    expect(runs[0]?.id).toBe(latest.id);
    expect(runs.some((r) => r.id === 'r0')).toBe(false);
  });

  it('o limite descarta antes as corridas da conta e preserva as que só estão no aparelho', async () => {
    const kv = memoryStore();
    const repo = createLocalRunRepository(kv);
    const pending = await repo.save(session('2024-01-01T00:00:00.000Z'));
    const base = Date.parse('2025-01-01T00:00:00.000Z');
    await repo.put(
      Array.from({ length: MAX_STORED_RUNS }, (_, i) => ({
        ...session(new Date(base + i * 86_400_000).toISOString()),
        id: `s${i}`,
        ownerId: 'u1',
      })),
    );
    const runs = await repo.list();
    expect(runs).toHaveLength(MAX_STORED_RUNS);
    expect(runs.some((r) => r.id === pending.id)).toBe(true);
    expect(runs.some((r) => r.id === 's0')).toBe(false);
  });

  it('createRunId usa o início da corrida e um sufixo aleatório', () => {
    const id = createRunId('2026-12-20T10:00:00.000Z', () => 0.5);
    expect(id).toMatch(/^[0-9a-z]+-[0-9a-z]{6}$/);
    expect(id.startsWith(Date.parse('2026-12-20T10:00:00.000Z').toString(36))).toBe(true);
  });
});
