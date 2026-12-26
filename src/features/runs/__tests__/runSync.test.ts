import { ApiError } from '@/services/api';

import type { RunsApi } from '../api/runsApi';
import { createLocalRunRepository, RUN_HISTORY_KEY, type KeyValueStore } from '../history/runHistoryRepository';
import { createRunSync } from '../sync/runSync';
import type { RunSessionSummary, StoredRun } from '../types';

const memoryStore = (): KeyValueStore & { data: Record<string, string> } => {
  const data: Record<string, string> = {};
  return {
    data,
    getItem: async (k) => data[k] ?? null,
    setItem: async (k, v) => void (data[k] = v),
    removeItem: async (k) => void delete data[k],
  };
};

const ROUTE: [number, number][][] = [
  [
    [-23.5, -46.6],
    [-23.501, -46.601],
  ],
];

const summary = (startedAt: string, extra: Partial<RunSessionSummary> = {}): RunSessionSummary => ({
  type: 'distance',
  startedAt,
  endedAt: new Date(Date.parse(startedAt) + 600_000).toISOString(),
  totalElapsedMs: 600_000,
  completed: true,
  distanceKm: 1,
  ...extra,
});

/** API falsa em memória com o mesmo comportamento do backend (lista sem trajeto, 404 → null). */
function fakeApi() {
  const server = new Map<string, StoredRun>();
  let seq = 0;
  let offline = false;
  const fail = () => {
    if (offline) throw new ApiError('sem rede', 0);
  };
  const api: RunsApi = {
    create: jest.fn(async (run: RunSessionSummary) => {
      fail();
      const created = { ...run, id: `uuid-${++seq}` } as StoredRun;
      delete created.ownerId;
      server.set(created.id, created);
      return created;
    }),
    list: jest.fn(async () => {
      fail();
      return [...server.values()]
        .map((r) =>
          r.gps ? { ...r, gps: { distanceKm: r.gps.distanceKm, avgPaceSecPerKm: r.gps.avgPaceSecPerKm } } : r,
        )
        .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
    }),
    get: jest.fn(async (id: string) => {
      fail();
      return server.get(id) ?? null;
    }),
    remove: jest.fn(async (id: string) => {
      fail();
      server.delete(id);
    }),
  };
  return { api, server, setOffline: (v: boolean) => (offline = v) };
}

function setup() {
  const kv = memoryStore();
  const repo = createLocalRunRepository(kv);
  const remote = fakeApi();
  return { kv, repo, ...remote, sync: createRunSync({ repo, api: remote.api }) };
}

describe('sincronização de corridas', () => {
  it('visitante: só o aparelho, sem chamar a API', async () => {
    const { repo, api, sync } = setup();
    await repo.save(summary('2026-12-20T10:00:00.000Z'));
    const { runs, remoteError } = await sync.list(null);
    expect(runs).toHaveLength(1);
    expect(remoteError).toBeNull();
    expect(api.list).not.toHaveBeenCalled();
    expect(api.create).not.toHaveBeenCalled();
  });

  it('logado: envia as pendentes, troca o id local pelo da API e não duplica', async () => {
    const { repo, kv, api, server, sync } = setup();
    const local = await repo.save(
      summary('2026-12-20T10:00:00.000Z', { gps: { distanceKm: 1, avgPaceSecPerKm: 600, route: ROUTE } }),
    );
    expect(await sync.syncPending('u1')).toBe(1);
    expect(api.create).toHaveBeenCalledWith(
      expect.objectContaining({ gps: expect.objectContaining({ route: ROUTE }) }),
    );
    const [stored] = await repo.list();
    expect(stored).toMatchObject({ id: 'uuid-1', ownerId: 'u1' });
    expect(await repo.get(local.id)).toBeNull();
    // o trajeto continua no aparelho, agora na chave do novo id
    expect(kv.data[`${RUN_HISTORY_KEY}.route.uuid-1`]).toBeDefined();
    expect(kv.data[`${RUN_HISTORY_KEY}.route.${local.id}`]).toBeUndefined();

    const { runs } = await sync.list('u1');
    expect(runs.map((r) => r.id)).toEqual(['uuid-1']);
    expect(server.size).toBe(1);
    expect(await sync.syncPending('u1')).toBe(0);
  });

  it('mescla a conta (outro aparelho) com as pendentes, mais recentes primeiro', async () => {
    const { repo, server, sync, setOffline } = setup();
    server.set('uuid-9', { ...summary('2026-12-22T10:00:00.000Z'), id: 'uuid-9' });
    await repo.save(summary('2026-12-21T10:00:00.000Z'));
    setOffline(false);
    const { runs } = await sync.list('u1');
    expect(runs.map((r) => r.ownerId)).toEqual(['u1', 'u1']);
    expect(runs[0]!.id).toBe('uuid-9');
    // ficou em cache: offline mostra as duas
    setOffline(true);
    const offline = await sync.list('u1');
    expect(offline.runs).toHaveLength(2);
    expect(offline.remoteError).toBe('sem rede');
  });

  it('sem rede a corrida não se perde: fica pendente e vai na próxima', async () => {
    const { repo, sync, setOffline } = setup();
    await repo.save(summary('2026-12-20T10:00:00.000Z'));
    setOffline(true);
    expect(await sync.syncPending('u1')).toBe(0);
    expect((await repo.list())[0]?.ownerId).toBeUndefined();
    setOffline(false);
    expect(await sync.syncPending('u1')).toBe(1);
  });

  it('POST gravado com a resposta perdida não vira duplicata no reenvio', async () => {
    const { repo, api, server, sync } = setup();
    await repo.save(summary('2026-12-20T10:00:00.000Z'));
    const create = api.create as jest.Mock;
    const real = create.getMockImplementation()!;
    create.mockImplementationOnce(async (run: RunSessionSummary) => {
      await real(run);
      throw new ApiError('sem rede', 0);
    });
    expect(await sync.syncPending('u1')).toBe(0);
    expect(server.size).toBe(1);
    await sync.syncPending('u1');
    expect(server.size).toBe(1);
    expect(await repo.list()).toEqual([expect.objectContaining({ id: 'uuid-1', ownerId: 'u1' })]);
  });

  it('pendente apagada durante o envio não fica na API nem volta ao aparelho', async () => {
    const { repo, api, server, sync } = setup();
    const local = await repo.save(summary('2026-12-20T10:00:00.000Z'));
    const create = api.create as jest.Mock;
    const real = create.getMockImplementation()!;
    let release!: () => void;
    create.mockImplementationOnce(async (run: RunSessionSummary) => {
      await new Promise<void>((r) => (release = r));
      return real(run);
    });
    const sending = sync.syncPending('u1');
    await new Promise((r) => setTimeout(r, 0));
    await sync.remove(local, 'u1');
    release();
    await sending;
    expect(server.size).toBe(0);
    expect(await repo.list()).toEqual([]);
  });

  it('apagar com o id antigo depois do envio apaga a corrida enviada', async () => {
    const { repo, api, server, sync } = setup();
    const local = await repo.save(summary('2026-12-20T10:00:00.000Z'));
    await sync.syncPending('u1');
    await sync.remove(local, 'u1');
    expect(api.remove).toHaveBeenCalledWith('uuid-1');
    expect(server.size).toBe(0);
    expect(await repo.list()).toEqual([]);
  });

  it('corrida recusada pela API (400) fica no aparelho e não trava as outras', async () => {
    const { repo, api, sync } = setup();
    await repo.save(summary('2026-12-20T10:00:00.000Z'));
    await repo.save(summary('2026-12-21T10:00:00.000Z'));
    const create = api.create as jest.Mock;
    const real = create.getMockImplementation()!;
    create
      .mockImplementationOnce(async () => {
        throw new ApiError('inválida', 400);
      })
      .mockImplementation(real);
    expect(await sync.syncPending('u1')).toBe(1);
    expect((await repo.list()).filter((r) => !r.ownerId)).toHaveLength(1);
  });

  it('chamadas simultâneas não enviam a mesma corrida duas vezes', async () => {
    const { repo, api, sync } = setup();
    await repo.save(summary('2026-12-20T10:00:00.000Z'));
    await Promise.all([sync.syncPending('u1'), sync.syncPending('u1'), sync.list('u1')]);
    expect(api.create).toHaveBeenCalledTimes(1);
  });

  it('apagada na conta por outro aparelho sai do cache', async () => {
    const { server, sync, repo } = setup();
    server.set('uuid-9', { ...summary('2026-12-22T10:00:00.000Z'), id: 'uuid-9' });
    await sync.list('u1');
    server.delete('uuid-9');
    expect((await sync.list('u1')).runs).toEqual([]);
    expect(await repo.list()).toEqual([]);
  });

  it('corridas de outra conta não aparecem nem são enviadas', async () => {
    const { repo, api, sync } = setup();
    await repo.put([{ ...summary('2026-12-20T10:00:00.000Z'), id: 'uuid-x', ownerId: 'outra' }]);
    expect((await sync.list(null)).runs).toEqual([]);
    (api.list as jest.Mock).mockRejectedValueOnce(new ApiError('sem rede', 0));
    expect((await sync.list('u1')).runs).toEqual([]);
    expect(await sync.get('uuid-x', 'u1')).toBeNull();
    expect(api.create).not.toHaveBeenCalled();
  });

  it('pendente feita com outra conta não vai para esta nem aparece; a de visitante vai', async () => {
    const { repo, api, sync } = setup();
    await repo.save({ ...summary('2026-12-20T10:00:00.000Z'), pendingFor: 'outra' });
    await repo.save(summary('2026-12-21T10:00:00.000Z'));
    expect((await sync.list(null)).runs).toHaveLength(1);
    expect(await sync.syncPending('u1')).toBe(1);
    expect(api.create).toHaveBeenCalledTimes(1);
    expect((await sync.list('u1')).runs.map((r) => r.startedAt)).toEqual(['2026-12-21T10:00:00.000Z']);
    expect(await sync.syncPending('outra')).toBe(1);
  });

  it('detalhe: busca na API com o trajeto e guarda em cache; 404 remove do aparelho', async () => {
    const { server, sync, setOffline } = setup();
    server.set('uuid-9', {
      ...summary('2026-12-22T10:00:00.000Z'),
      id: 'uuid-9',
      gps: { distanceKm: 1, avgPaceSecPerKm: 600, route: ROUTE },
    });
    await sync.list('u1');
    expect((await sync.get('uuid-9', 'u1'))?.gps?.route).toEqual(ROUTE);
    setOffline(true);
    expect((await sync.get('uuid-9', 'u1'))?.gps?.route).toEqual(ROUTE);
    setOffline(false);
    server.delete('uuid-9');
    expect(await sync.get('uuid-9', 'u1')).toBeNull();
    // saiu do cache: offline não há o que mostrar
    setOffline(true);
    await expect(sync.get('uuid-9', 'u1')).rejects.toThrow('sem rede');
  });

  it('detalhe sem cache e sem rede: lança para a tela oferecer "tentar de novo"', async () => {
    const { sync, setOffline } = setup();
    setOffline(true);
    await expect(sync.get('uuid-1', 'u1')).rejects.toThrow('sem rede');
  });

  it('apagar: na conta e no aparelho; sem rede, a da conta continua', async () => {
    const { repo, server, sync, setOffline } = setup();
    await repo.save(summary('2026-12-20T10:00:00.000Z'));
    await sync.syncPending('u1');
    const [run] = await repo.list();
    setOffline(true);
    await expect(sync.remove(run!, 'u1')).rejects.toThrow('sem rede');
    expect(await repo.list()).toHaveLength(1);
    setOffline(false);
    await sync.remove(run!, 'u1');
    expect(server.size).toBe(0);
    expect(await repo.list()).toEqual([]);
    await expect(sync.remove({ ...run!, ownerId: 'outra' }, null)).rejects.toThrow('Entre na conta');
  });

  it('apagar corrida pendente não chama a API', async () => {
    const { repo, api, sync } = setup();
    const saved = await repo.save(summary('2026-12-20T10:00:00.000Z'));
    await sync.remove(saved, 'u1');
    expect(api.remove).not.toHaveBeenCalled();
    expect(await repo.list()).toEqual([]);
  });
});
