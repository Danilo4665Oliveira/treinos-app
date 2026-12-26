import { ApiError } from '@/services/api';

import { EMPTY_HR_PROFILE, type HrProfile } from '../engine/zones';
import { createHrProfileSync, GUEST_HR_PROFILE_KEY, LocalSaveError, type JsonStorage } from '../sync/hrProfileSync';

const A: HrProfile = { age: 30, maxHr: null, restingHr: 55 };
const B: HrProfile = { age: 40, maxHr: 180, restingHr: 60 };
const C: HrProfile = { age: 50, maxHr: 170, restingHr: 58 };

function memoryStorage() {
  const data = new Map<string, unknown>();
  const store: JsonStorage & { data: Map<string, unknown>; failWrites: boolean } = {
    data,
    failWrites: false,
    getJson: async <T>(k: string) => (data.has(k) ? (data.get(k) as T) : null),
    setJson: async (k, v) => {
      if (store.failWrites) throw new Error('disco cheio');
      data.set(k, v);
    },
    remove: async (k) => {
      data.delete(k);
    },
  };
  return store;
}

function fakeRemote() {
  const accounts = new Map<string, HrProfile>();
  let current = 'u1';
  let offline = false;
  const api = {
    get: jest.fn(async () => {
      if (offline) throw new ApiError('sem rede', 0);
      return accounts.get(current) ?? EMPTY_HR_PROFILE;
    }),
    put: jest.fn(async (p: HrProfile) => {
      if (offline) throw new ApiError('sem rede', 0);
      accounts.set(current, p);
      return p;
    }),
  };
  return {
    api,
    accounts,
    as: (u: string) => (current = u),
    setOffline: (v: boolean) => (offline = v),
  };
}

function setup() {
  const storage = memoryStorage();
  const remote = fakeRemote();
  return { storage, ...remote, sync: createHrProfileSync({ storage, api: remote.api }) };
}

describe('perfil de FC por conta', () => {
  it('perfil de uma conta não aparece para visitante nem é enviado para outra conta', async () => {
    const { sync, as, accounts } = setup();
    await sync.save('u1', B);
    expect(await sync.load('u1')).toEqual(B);
    expect(await sync.load(null)).toEqual(EMPTY_HR_PROFILE);
    as('u2');
    expect(await sync.sync('u2')).toEqual(EMPTY_HR_PROFILE);
    expect(accounts.has('u2')).toBe(false);
  });

  it('pendência offline de uma conta só é enviada para ela', async () => {
    const { sync, as, accounts, setOffline } = setup();
    setOffline(true);
    expect((await sync.save('u1', B)).savedTo).toBe('device');
    setOffline(false);
    as('u2');
    await sync.sync('u2');
    expect(accounts.has('u2')).toBe(false);
    as('u1');
    expect(await sync.sync('u1')).toEqual(B);
    expect(accounts.get('u1')).toEqual(B);
  });

  it('perfil do visitante semeia a conta vazia no primeiro login', async () => {
    const { sync, accounts } = setup();
    expect((await sync.save(null, A)).savedTo).toBe('device');
    expect(await sync.sync('u1')).toEqual(A);
    expect(accounts.get('u1')).toEqual(A);
  });

  it('edição feita durante a sincronização inicial não é sobrescrita', async () => {
    const { sync, api, accounts } = setup();
    accounts.set('u1', B);
    let release!: () => void;
    api.get.mockImplementationOnce(async () => {
      await new Promise<void>((r) => (release = r));
      return B;
    });
    const syncing = sync.sync('u1');
    const saving = sync.save('u1', C);
    await new Promise((r) => setTimeout(r, 0));
    release();
    await syncing;
    expect((await saving).profile).toEqual(C);
    expect(accounts.get('u1')).toEqual(C);
    expect(await sync.load('u1')).toEqual(C);
  });

  it('falha ao gravar no aparelho é informada, não vira sucesso', async () => {
    const { sync, storage } = setup();
    storage.failWrites = true;
    await expect(sync.save(null, A)).rejects.toBeInstanceOf(LocalSaveError);
    expect(storage.data.has(GUEST_HR_PROFILE_KEY)).toBe(false);
  });

  it('API recusa (400): erro propagado, nada salvo', async () => {
    const { sync, api, storage } = setup();
    api.put.mockRejectedValueOnce(new ApiError('inválido', 400));
    await expect(sync.save('u1', A)).rejects.toMatchObject({ status: 400 });
    expect(storage.data.size).toBe(0);
  });
});
