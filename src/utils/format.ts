/** Formata milissegundos como mm:ss ou h:mm:ss. */
export function formatDuration(ms: number, { roundUp = false }: { roundUp?: boolean } = {}): string {
  const safe = Math.max(0, ms);
  const totalSeconds = roundUp ? Math.ceil(safe / 1000) : Math.floor(safe / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

/** Formata segundos de configuração ("1 min 30 s", "45 s", "2 min"). */
export function formatSecondsLabel(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds} s`;
  if (seconds === 0) return `${minutes} min`;
  return `${minutes} min ${seconds} s`;
}

/** Ritmo médio em min/km (ex.: "5:30 /km"). Retorna "--" se não for possível calcular. */
export function formatPace(elapsedMs: number, distanceKm: number): string {
  if (distanceKm <= 0 || elapsedMs <= 0) return '--';
  const secondsPerKm = Math.round(elapsedMs / 1000 / distanceKm);
  const minutes = Math.floor(secondsPerKm / 60);
  const seconds = secondsPerKm % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')} /km`;
}

/** Formata um ritmo em segundos por km (ex.: 330 → "5:30 /km"); `null` vira "--". */
export function formatPaceSeconds(secPerKm: number | null): string {
  if (secPerKm === null || !Number.isFinite(secPerKm) || secPerKm <= 0) return '--';
  return formatPace(secPerKm * 1000, 1);
}

/** Converte texto digitado (aceita vírgula) em km. Retorna null se inválido. */
export function parseDistanceKm(input: string): number | null {
  const normalized = input.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0 || value > 500) return null;
  return Math.round(value * 100) / 100;
}

export function formatKm(km: number): string {
  return `${km.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} km`;
}

/** Data e hora curtas em pt-BR (ex.: "25 de dez. de 2026 · 16:45"). */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--';
  const date = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${date} · ${time}`;
}
