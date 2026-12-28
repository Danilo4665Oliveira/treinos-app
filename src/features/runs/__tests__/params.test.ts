import {
  cycleConfigToParams,
  parseCycleParams,
  parseDistanceParam,
  parseSoundParam,
  parseVoiceParam,
  parseZoneBandParam,
  zoneCoachToParams,
} from '../params';

describe('params de rota', () => {
  const config = { cycles: 8, runSeconds: 60, walkSeconds: 90, warmupSeconds: 300, cooldownSeconds: 0 };

  it('ida e volta preserva a configuração', () => {
    expect(parseCycleParams(cycleConfigToParams(config, false))).toEqual({ config, sound: false });
    expect(parseCycleParams(cycleConfigToParams(config, true))?.sound).toBe(true);
  });

  it('rejeita valores fora dos limites ou malformados', () => {
    expect(parseCycleParams({ ...cycleConfigToParams(config, true), ciclos: '0' })).toBeNull();
    expect(parseCycleParams({ ...cycleConfigToParams(config, true), correr: 'abc' })).toBeNull();
    expect(parseCycleParams({ ciclos: '3' })).toBeNull();
  });

  it('parseSoundParam', () => {
    expect(parseSoundParam({})).toBe(true);
    expect(parseSoundParam({ som: '1' })).toBe(true);
    expect(parseSoundParam({ som: '0' })).toBe(false);
    expect(parseSoundParam({ som: ['0'] })).toBe(false);
  });

  it('parseDistanceParam', () => {
    expect(parseDistanceParam({ km: '5' })).toBe(5);
    expect(parseDistanceParam({ km: '2.5' })).toBe(2.5);
    expect(parseDistanceParam({ km: '-1' })).toBeNull();
    expect(parseDistanceParam({})).toBeNull();
  });

  it('treinador de zona: ida e volta', () => {
    const p = zoneCoachToParams({ min: 2, max: 3 }, true);
    expect(p).toEqual({ zmin: '2', zmax: '3', voz: '1' });
    expect(parseZoneBandParam(p)).toEqual({ min: 2, max: 3 });
    expect(parseVoiceParam(p)).toBe(true);
  });

  it('treinador de zona: sem faixa ou com voz desligada não emite params', () => {
    expect(zoneCoachToParams(null, true)).toEqual({});
    expect(zoneCoachToParams({ min: 2, max: 3 }, false)).toEqual({});
  });

  it('parseZoneBandParam rejeita faixas inválidas', () => {
    expect(parseZoneBandParam({})).toBeNull();
    expect(parseZoneBandParam({ zmin: '3', zmax: '2' })).toBeNull(); // min > max
    expect(parseZoneBandParam({ zmin: '0', zmax: '3' })).toBeNull(); // fora de 1..5
    expect(parseZoneBandParam({ zmin: '2', zmax: '6' })).toBeNull();
    expect(parseZoneBandParam({ zmin: 'x', zmax: '3' })).toBeNull();
    expect(parseZoneBandParam({ zmin: '4', zmax: '4' })).toEqual({ min: 4, max: 4 });
  });

  it('parseVoiceParam só liga com voz=1', () => {
    expect(parseVoiceParam({})).toBe(false);
    expect(parseVoiceParam({ voz: '0' })).toBe(false);
    expect(parseVoiceParam({ voz: '1' })).toBe(true);
  });
});
