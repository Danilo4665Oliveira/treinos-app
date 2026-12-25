import { estimateMaxHr, HR_ZONES, resolveHrSettings, zoneForBpm, zoneRanges } from '../engine/zones';

describe('zonas de FC', () => {
  it('estima FCmax por 220 − idade', () => {
    expect(estimateMaxHr(30)).toBe(190);
    expect(resolveHrSettings({ age: 30, maxHr: null, restingHr: null })).toEqual({
      maxHr: 190,
      restingHr: null,
      source: 'age',
    });
  });

  it('FCmax manual tem prioridade sobre a idade', () => {
    expect(resolveHrSettings({ age: 30, maxHr: 200, restingHr: null })?.maxHr).toBe(200);
    expect(resolveHrSettings({ age: 30, maxHr: 200, restingHr: null })?.source).toBe('manual');
  });

  it('sem dados válidos retorna null e ignora FC de repouso inválida', () => {
    expect(resolveHrSettings({ age: null, maxHr: null, restingHr: 60 })).toBeNull();
    expect(resolveHrSettings({ age: 3, maxHr: 999, restingHr: null })).toBeNull();
    expect(resolveHrSettings({ age: 30, maxHr: null, restingHr: 10 })?.restingHr).toBeNull();
  });

  it('possui 5 zonas contíguas de 50% a 100%', () => {
    expect(HR_ZONES).toHaveLength(5);
    expect(HR_ZONES[0]?.minPct).toBe(0.5);
    expect(HR_ZONES[4]?.maxPct).toBe(1);
    HR_ZONES.slice(1).forEach((z, i) => expect(z.minPct).toBe(HR_ZONES[i]?.maxPct));
  });

  it('classifica BPM por % da FCmax (limite inferior inclusivo)', () => {
    const s = { maxHr: 200, restingHr: null, source: 'manual' as const };
    expect(zoneForBpm(99, s)).toBeNull();
    expect(zoneForBpm(100, s)?.id).toBe(1);
    expect(zoneForBpm(119, s)?.id).toBe(1);
    expect(zoneForBpm(120, s)?.id).toBe(2);
    expect(zoneForBpm(150, s)?.id).toBe(3);
    expect(zoneForBpm(170, s)?.id).toBe(4);
    expect(zoneForBpm(180, s)?.id).toBe(5);
    expect(zoneForBpm(215, s)?.id).toBe(5);
  });

  it('usa Karvonen quando há FC de repouso', () => {
    const s = { maxHr: 200, restingHr: 60, source: 'manual' as const };
    // reserva = 140; Z3 começa em 60 + 0,7 × 140 = 158
    expect(zoneForBpm(157, s)?.id).toBe(2);
    expect(zoneForBpm(158, s)?.id).toBe(3);
    expect(zoneRanges(s).map((z) => [z.minBpm, z.maxBpm])).toEqual([
      [130, 143],
      [144, 157],
      [158, 171],
      [172, 185],
      [186, 200],
    ]);
  });

  it('faixas exibidas batem com a classificação nos limites', () => {
    const s = resolveHrSettings({ age: null, maxHr: 189, restingHr: null })!;
    for (const z of zoneRanges(s)) {
      expect(zoneForBpm(z.minBpm, s)?.id).toBe(z.id);
      expect(zoneForBpm(z.maxBpm, s)?.id).toBe(z.id);
    }
    expect(zoneRanges(s)[1]?.minBpm).toBe(114);
  });
});
