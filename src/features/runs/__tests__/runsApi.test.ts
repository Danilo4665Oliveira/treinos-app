import { ApiParseError } from '@/services/parse';

import { parseRemoteRun, parseRemoteRunList, toCreateRunBody } from '../api/runsApi';
import type { StoredRun } from '../types';

const local: StoredRun = {
  id: 'mjx1-abc123',
  ownerId: undefined,
  type: 'cycles',
  startedAt: '2026-12-26T10:00:00.000Z',
  endedAt: '2026-12-26T10:30:00.000Z',
  totalElapsedMs: 1_800_000.4,
  completed: false,
  cycleConfig: { cycles: 6, runSeconds: 60, walkSeconds: 90, warmupSeconds: 300, cooldownSeconds: 0 },
  completedCycles: 4,
  heartRate: { avgBpm: 150, maxBpm: 175, timeInZoneMs: { 0: 0, 1: 1000.5, 2: 2000, 3: 3000, 4: 4000, 5: 0 } },
};

// Resposta real de POST /runs da API.
const REMOTE = {
  type: 'distance',
  startedAt: '2026-12-26T10:00:00.000Z',
  endedAt: '2026-12-26T10:30:00.000Z',
  totalElapsedMs: 1800000,
  completed: true,
  distanceKm: 5,
  heartRate: { avgBpm: 150, maxBpm: 175, timeInZoneMs: { '0': 0, '1': 1000, '2': 2000, '3': 3000, '4': 4000, '5': 0 } },
  gps: {
    distanceKm: 5.01,
    avgPaceSecPerKm: 359.3,
    route: [
      [
        [-23.5, -46.6],
        [-23.501, -46.601],
      ],
    ],
  },
  id: 'c1330839-67c5-43a3-abd6-ef6c02112c51',
};

describe('toCreateRunBody', () => {
  it('tira id/ownerId, arredonda inteiros e omite campos ausentes', () => {
    const body = toCreateRunBody(local);
    expect(body).not.toHaveProperty('id');
    expect(body).not.toHaveProperty('ownerId');
    expect(body).not.toHaveProperty('gps');
    expect(body).not.toHaveProperty('distanceKm');
    expect(body.totalElapsedMs).toBe(1_800_000);
    expect(body.cycleConfig).toEqual(local.cycleConfig);
    expect(body.completedCycles).toBe(4);
    // tempo em zona aceita fração (z.number().min(0))
    expect(body.heartRate?.timeInZoneMs[1]).toBe(1000.5);
  });

  it('envia o trajeto só quando tem segmentos', () => {
    const gps = { distanceKm: 5, avgPaceSecPerKm: null, route: [] as [number, number][][] };
    expect(toCreateRunBody({ ...local, type: 'distance', gps }).gps).toEqual({ distanceKm: 5, avgPaceSecPerKm: null });
    const route: [number, number][][] = [
      [
        [-23.5, -46.6],
        [-23.501, -46.601],
      ],
    ];
    expect(toCreateRunBody({ ...local, gps: { ...gps, route } }).gps?.route).toBe(route);
  });
});

describe('parseRemoteRun', () => {
  it('lê o RunSession da API (chaves de zona como texto)', () => {
    const run = parseRemoteRun(REMOTE);
    expect(run.id).toBe(REMOTE.id);
    expect(run.heartRate?.timeInZoneMs[4]).toBe(4000);
    expect(run.gps?.route).toHaveLength(1);
  });

  it('ignora ownerId vindo de fora e recusa formato inválido', () => {
    expect(parseRemoteRun({ ...REMOTE, ownerId: 'x' })).not.toHaveProperty('ownerId');
    expect(() => parseRemoteRun({ ...REMOTE, type: 'walk' })).toThrow(ApiParseError);
    expect(() => parseRemoteRunList({})).toThrow(ApiParseError);
    expect(() => parseRemoteRunList([REMOTE, { id: 1 }])).toThrow('corridas[1]');
  });
});
