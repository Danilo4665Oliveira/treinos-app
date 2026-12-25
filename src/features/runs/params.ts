import type { CycleRunConfig } from './types';
import { MAX_CYCLES } from './engine/phases';

/**
 * Serialização da configuração das corridas para parâmetros de rota
 * (expo-router só trafega strings). Toda entrada é validada e limitada.
 */

export const LIMITS = {
  cycles: { min: 1, max: MAX_CYCLES },
  runSeconds: { min: 5, max: 60 * 60 },
  walkSeconds: { min: 0, max: 60 * 60 },
  warmupSeconds: { min: 0, max: 60 * 60 },
  cooldownSeconds: { min: 0, max: 60 * 60 },
} as const;

export type RouteParams = Record<string, string | string[] | undefined>;

function readInt(params: RouteParams, key: string): number | null {
  const raw = params[key];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined || !/^\d+$/.test(value)) return null;
  return Number(value);
}

function inRange(value: number | null, { min, max }: { min: number; max: number }): value is number {
  return value !== null && value >= min && value <= max;
}

export function cycleConfigToParams(config: CycleRunConfig, sound: boolean) {
  return {
    ciclos: String(config.cycles),
    correr: String(config.runSeconds),
    caminhar: String(config.walkSeconds),
    aquecimento: String(config.warmupSeconds),
    desaquecimento: String(config.cooldownSeconds),
    som: sound ? '1' : '0',
  };
}

export function parseCycleParams(params: RouteParams): { config: CycleRunConfig; sound: boolean } | null {
  const cycles = readInt(params, 'ciclos');
  const runSeconds = readInt(params, 'correr');
  const walkSeconds = readInt(params, 'caminhar');
  const warmupSeconds = readInt(params, 'aquecimento') ?? 0;
  const cooldownSeconds = readInt(params, 'desaquecimento') ?? 0;
  if (
    !inRange(cycles, LIMITS.cycles) ||
    !inRange(runSeconds, LIMITS.runSeconds) ||
    !inRange(walkSeconds, LIMITS.walkSeconds) ||
    !inRange(warmupSeconds, LIMITS.warmupSeconds) ||
    !inRange(cooldownSeconds, LIMITS.cooldownSeconds)
  ) {
    return null;
  }
  return {
    config: { cycles, runSeconds, walkSeconds, warmupSeconds, cooldownSeconds },
    sound: params.som !== '0',
  };
}

export function parseDistanceParam(params: RouteParams): number | null {
  const raw = params.km;
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isFinite(value) || value <= 0 || value > 500) return null;
  return value;
}

/** Sons ligados, salvo `som=0`. */
export function parseSoundParam(params: RouteParams): boolean {
  const raw = params.som;
  return (Array.isArray(raw) ? raw[0] : raw) !== '0';
}
