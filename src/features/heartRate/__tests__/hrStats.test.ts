import {
  addHrSample,
  createHrStats,
  MAX_SAMPLE_GAP_MS,
  pauseHrStats,
  summarizeHrStats,
  type HrSample,
} from '../engine/hrStats';

const T0 = 1_700_000_000_000;
const feed = (samples: HrSample[]) => samples.reduce(addHrSample, createHrStats());

describe('hrStats (time-in-zone)', () => {
  it('credita o intervalo à zona da leitura anterior e calcula média/máximo', () => {
    const stats = feed([
      { at: T0, bpm: 120, zone: 2, counting: true },
      { at: T0 + 1_000, bpm: 150, zone: 3, counting: true },
      { at: T0 + 3_000, bpm: 180, zone: 5, counting: true },
    ]);
    expect(stats.timeInZoneMs).toMatchObject({ 2: 1_000, 3: 2_000, 5: 0 });
    expect(summarizeHrStats(stats)).toMatchObject({ avgBpm: 150, maxBpm: 180 });
  });

  it('ignora o tempo e as leituras durante a pausa', () => {
    const stats = feed([
      { at: T0, bpm: 120, zone: 2, counting: true },
      { at: T0 + 1_000, bpm: 200, zone: 5, counting: false },
      { at: T0 + 4_000, bpm: 130, zone: 2, counting: true },
      { at: T0 + 5_000, bpm: 130, zone: 2, counting: true },
    ]);
    expect(stats.timeInZoneMs[2]).toBe(1_000);
    expect(stats.timeInZoneMs[5]).toBe(0);
    expect(summarizeHrStats(stats)?.maxBpm).toBe(130);
  });

  it('pausa sem leituras no meio não credita o tempo pausado', () => {
    let stats = feed([{ at: T0, bpm: 120, zone: 2, counting: true }]);
    stats = pauseHrStats(stats, T0 + 500);
    stats = addHrSample(stats, { at: T0 + 4_000, bpm: 130, zone: 3, counting: true });
    stats = addHrSample(stats, { at: T0 + 5_000, bpm: 130, zone: 3, counting: true });
    expect(stats.timeInZoneMs[2]).toBe(500);
    expect(stats.timeInZoneMs[3]).toBe(1_000);
  });

  it('limita lacunas longas (cinta desconectada)', () => {
    const stats = feed([
      { at: T0, bpm: 140, zone: 3, counting: true },
      { at: T0 + 60_000, bpm: 140, zone: 3, counting: true },
    ]);
    expect(stats.timeInZoneMs[3]).toBe(MAX_SAMPLE_GAP_MS);
  });

  it('descarta BPM inválido e leituras fora de ordem; sem leituras não há resumo', () => {
    expect(summarizeHrStats(createHrStats())).toBeNull();
    const stats = feed([
      { at: T0, bpm: 0, zone: null, counting: true },
      { at: T0 + 1_000, bpm: 140, zone: 3, counting: true },
      { at: T0 + 500, bpm: 190, zone: 5, counting: true },
    ]);
    expect(stats.samples).toBe(1);
    expect(stats.maxBpm).toBe(140);
  });

  it('sem perfil (zona nula) conta média/máximo mas não tempo em zona', () => {
    const stats = feed([
      { at: T0, bpm: 140, zone: null, counting: true },
      { at: T0 + 1_000, bpm: 160, zone: null, counting: true },
    ]);
    expect(Object.values(stats.timeInZoneMs).every((v) => v === 0)).toBe(true);
    expect(summarizeHrStats(stats)).toMatchObject({ avgBpm: 150, maxBpm: 160 });
  });
});
