import { cycleConfigToParams, parseCycleParams, parseDistanceParam, parseSoundParam } from '../params';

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
});
