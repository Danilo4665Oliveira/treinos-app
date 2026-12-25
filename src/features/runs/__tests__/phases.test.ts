import { buildCyclePhases, countCycles, totalPhasesDuration } from '../engine/phases';

describe('buildCyclePhases', () => {
  it('alterna correr/caminhar por N ciclos', () => {
    const phases = buildCyclePhases({ cycles: 3, runSeconds: 60, walkSeconds: 30, warmupSeconds: 0, cooldownSeconds: 0 });
    expect(phases.map((p) => `${p.kind}${p.cycle}`)).toEqual(['run1', 'walk1', 'run2', 'walk2', 'run3', 'walk3']);
    expect(phases[0]?.durationMs).toBe(60_000);
    expect(phases[1]?.durationMs).toBe(30_000);
  });

  it('inclui aquecimento no início e desaquecimento no fim', () => {
    const phases = buildCyclePhases({ cycles: 2, runSeconds: 60, walkSeconds: 60, warmupSeconds: 300, cooldownSeconds: 120 });
    expect(phases.map((p) => p.kind)).toEqual(['warmup', 'run', 'walk', 'run', 'walk', 'cooldown']);
    expect(phases[0]).toEqual({ kind: 'warmup', durationMs: 300_000 });
    expect(phases[5]).toEqual({ kind: 'cooldown', durationMs: 120_000 });
  });

  it('omite a caminhada quando a duração é zero', () => {
    const phases = buildCyclePhases({ cycles: 2, runSeconds: 45, walkSeconds: 0, warmupSeconds: 0, cooldownSeconds: 0 });
    expect(phases.map((p) => p.kind)).toEqual(['run', 'run']);
  });

  it('calcula duração total e número de ciclos', () => {
    const phases = buildCyclePhases({ cycles: 4, runSeconds: 90, walkSeconds: 30, warmupSeconds: 60, cooldownSeconds: 60 });
    expect(totalPhasesDuration(phases)).toBe((4 * 120 + 120) * 1000);
    expect(countCycles(phases)).toBe(4);
  });

  it('rejeita configurações inválidas', () => {
    expect(() => buildCyclePhases({ cycles: 0, runSeconds: 60, walkSeconds: 30, warmupSeconds: 0, cooldownSeconds: 0 })).toThrow();
    expect(() => buildCyclePhases({ cycles: 2, runSeconds: 0, walkSeconds: 30, warmupSeconds: 0, cooldownSeconds: 0 })).toThrow();
  });
});
