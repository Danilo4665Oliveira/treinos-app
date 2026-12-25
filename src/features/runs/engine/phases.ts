import type { CycleRunConfig, Phase } from '../types';

export const MAX_CYCLES = 50;

/**
 * Gera a sequência de fases de um treino intervalado:
 * [aquecimento?] → (correr → caminhar) × N → [desaquecimento?]
 *
 * Fases com duração 0 são omitidas (ex.: caminhada 0 = só corrida).
 */
export function buildCyclePhases(config: CycleRunConfig): Phase[] {
  const cycles = Math.floor(config.cycles);
  if (!Number.isFinite(cycles) || cycles < 1) {
    throw new Error('O número de ciclos deve ser pelo menos 1.');
  }
  if (config.runSeconds <= 0) {
    throw new Error('A fase de corrida deve ter duração maior que zero.');
  }

  const phases: Phase[] = [];
  const toMs = (seconds: number) => Math.max(0, Math.round(seconds)) * 1000;

  if (toMs(config.warmupSeconds) > 0) {
    phases.push({ kind: 'warmup', durationMs: toMs(config.warmupSeconds) });
  }
  for (let cycle = 1; cycle <= cycles; cycle++) {
    phases.push({ kind: 'run', durationMs: toMs(config.runSeconds), cycle });
    if (toMs(config.walkSeconds) > 0) {
      phases.push({ kind: 'walk', durationMs: toMs(config.walkSeconds), cycle });
    }
  }
  if (toMs(config.cooldownSeconds) > 0) {
    phases.push({ kind: 'cooldown', durationMs: toMs(config.cooldownSeconds) });
  }
  return phases;
}

/** Duração total planejada (ms) de uma lista de fases. */
export function totalPhasesDuration(phases: readonly Phase[]): number {
  return phases.reduce((sum, phase) => sum + phase.durationMs, 0);
}

/** Total de ciclos presentes na lista de fases. */
export function countCycles(phases: readonly Phase[]): number {
  return phases.reduce((max, phase) => Math.max(max, phase.cycle ?? 0), 0);
}
