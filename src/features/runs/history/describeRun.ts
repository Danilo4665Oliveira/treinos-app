import type { StoredRun } from '../types';
import { formatDuration, formatKm, formatPace, formatPaceSeconds } from '@/utils/format';

export function runTitle(run: StoredRun): string {
  if (run.type === 'distance') return `Por distância · ${run.distanceKm ? formatKm(run.distanceKm) : '--'}`;
  const cycles = run.cycleConfig?.cycles;
  return `Por ciclos · ${cycles ?? '--'} ${cycles === 1 ? 'ciclo' : 'ciclos'}`;
}

/** Distância percorrida: a do GPS; sem GPS, a meta só se a corrida foi concluída. */
export function runDistanceKm(run: StoredRun): number | null {
  if (run.gps) return run.gps.distanceKm;
  if (run.type === 'distance' && run.completed && run.distanceKm) return run.distanceKm;
  return null;
}

export function runPaceLabel(run: StoredRun): string | null {
  if (run.gps) return formatPaceSeconds(run.gps.avgPaceSecPerKm);
  const km = runDistanceKm(run);
  return km ? formatPace(run.totalElapsedMs, km) : null;
}

export function runDetailLines(run: StoredRun): { label: string; value: string }[] {
  const lines = [{ label: 'Duração', value: formatDuration(run.totalElapsedMs) }];
  if (run.type === 'distance') {
    if (run.distanceKm) lines.push({ label: 'Distância alvo', value: formatKm(run.distanceKm) });
    if (run.gps) {
      lines.push({ label: 'Distância (GPS)', value: formatKm(Math.round(run.gps.distanceKm * 100) / 100) });
      lines.push({ label: 'Ritmo médio (GPS)', value: formatPaceSeconds(run.gps.avgPaceSecPerKm) });
    } else if (run.completed && run.distanceKm) {
      lines.push({ label: 'Ritmo médio', value: formatPace(run.totalElapsedMs, run.distanceKm) });
    }
  } else if (run.cycleConfig) {
    const c = run.cycleConfig;
    lines.push({ label: 'Ciclos', value: `${run.completedCycles ?? 0} de ${c.cycles}` });
    lines.push({
      label: 'Correr / caminhar',
      value: `${formatDuration(c.runSeconds * 1000)} / ${formatDuration(c.walkSeconds * 1000)}`,
    });
    if (c.warmupSeconds > 0) lines.push({ label: 'Aquecimento', value: formatDuration(c.warmupSeconds * 1000) });
    if (c.cooldownSeconds > 0) lines.push({ label: 'Desaquecimento', value: formatDuration(c.cooldownSeconds * 1000) });
  }
  return lines;
}
