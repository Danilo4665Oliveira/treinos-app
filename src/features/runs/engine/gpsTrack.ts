/**
 * Rastreamento de distância/ritmo por GPS — módulo puro (sem React/Expo).
 *
 * Filtros aplicados a cada ponto:
 * - precisão: descarta pontos com `accuracy` ausente ou pior que MAX_ACCURACY_M;
 * - tremor: deslocamentos menores que MIN_STEP_M não avançam a âncora (somam quando acumularem);
 * - saltos: velocidade implícita acima de MAX_SPEED_MPS é descartada; após
 *   MAX_CONSECUTIVE_OUTLIERS descartes seguidos, reancora sem somar distância.
 * Pontos recebidos com a corrida pausada só reancoram (não somam distância).
 */

export interface GpsPoint {
  latitude: number;
  longitude: number;
  /** Raio de incerteza em metros. */
  accuracy: number | null;
  /** Timestamp (ms) do fix. */
  at: number;
}

export interface GpsTrack {
  distanceM: number;
  /** Último ponto aceito (âncora para o próximo trecho). */
  anchor: GpsPoint | null;
  /** Amostras (instante, distância acumulada) usadas no ritmo atual. */
  window: { at: number; distanceM: number }[];
  consecutiveOutliers: number;
  acceptedPoints: number;
}

export const MAX_ACCURACY_M = 25;
export const MIN_STEP_M = 3;
/** ~43 km/h: acima disso, para corrida, é salto de GPS. */
export const MAX_SPEED_MPS = 12;
export const MAX_CONSECUTIVE_OUTLIERS = 3;
/** Janela móvel (suavização) do ritmo atual. */
export const PACE_WINDOW_MS = 30_000;
const MIN_PACE_SPAN_MS = 8_000;
const MIN_PACE_DISTANCE_M = 15;
/** Sem ponto aceito há mais que isso, o ritmo atual é desconhecido (parado ou sem sinal). */
export const PACE_STALE_MS = 15_000;

const EARTH_RADIUS_M = 6_371_000;

export function haversineMeters(
  a: Pick<GpsPoint, 'latitude' | 'longitude'>,
  b: Pick<GpsPoint, 'latitude' | 'longitude'>,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function createGpsTrack(): GpsTrack {
  return { distanceM: 0, anchor: null, window: [], consecutiveOutliers: 0, acceptedPoints: 0 };
}

function isUsable(p: GpsPoint): boolean {
  return (
    Number.isFinite(p.latitude) &&
    Number.isFinite(p.longitude) &&
    Number.isFinite(p.at) &&
    p.accuracy !== null &&
    p.accuracy >= 0 &&
    p.accuracy <= MAX_ACCURACY_M
  );
}

function trimWindow(window: GpsTrack['window'], now: number): GpsTrack['window'] {
  const start = window.findIndex((s) => now - s.at <= PACE_WINDOW_MS);
  if (start <= 0) return start === -1 ? [] : window;
  return window.slice(start);
}

/** Recomeça a âncora e a janela do ritmo (ex.: ao pausar), mantendo a distância. */
export function reanchorGpsTrack(track: GpsTrack, point: GpsPoint | null = null): GpsTrack {
  return { ...track, anchor: point, window: [], consecutiveOutliers: 0 };
}

export function addGpsPoint(track: GpsTrack, point: GpsPoint, counting: boolean): GpsTrack {
  if (!isUsable(point)) return track;
  const { anchor } = track;
  if (!counting || anchor === null) {
    if (anchor !== null && point.at <= anchor.at) return track;
    return {
      ...reanchorGpsTrack(track, point),
      window: counting ? [{ at: point.at, distanceM: track.distanceM }] : [],
    };
  }
  if (point.at <= anchor.at) return track;

  const step = haversineMeters(anchor, point);
  const speed = step / ((point.at - anchor.at) / 1000);
  if (speed > MAX_SPEED_MPS) {
    const outliers = track.consecutiveOutliers + 1;
    if (outliers >= MAX_CONSECUTIVE_OUTLIERS) return reanchorGpsTrack(track, point);
    return { ...track, consecutiveOutliers: outliers };
  }
  if (step < MIN_STEP_M) return { ...track, consecutiveOutliers: 0 };

  const distanceM = track.distanceM + step;
  return {
    distanceM,
    anchor: point,
    window: trimWindow([...track.window, { at: point.at, distanceM }], point.at),
    consecutiveOutliers: 0,
    acceptedPoints: track.acceptedPoints + 1,
  };
}

/** Ritmo atual (s/km) pela janela móvel; `null` se ainda não há dados suficientes. */
export function currentPaceSecPerKm(track: GpsTrack, now: number): number | null {
  const { window } = track;
  const first = window[0];
  const last = window[window.length - 1];
  if (!first || !last || window.length < 2) return null;
  if (now - last.at > PACE_STALE_MS) return null;
  const span = last.at - first.at;
  const dist = last.distanceM - first.distanceM;
  if (span < MIN_PACE_SPAN_MS || dist < MIN_PACE_DISTANCE_M) return null;
  return span / 1000 / (dist / 1000);
}

/** Ritmo médio (s/km) = tempo de corrida / distância medida. */
export function averagePaceSecPerKm(elapsedMs: number, distanceM: number): number | null {
  if (elapsedMs <= 0 || distanceM < MIN_PACE_DISTANCE_M) return null;
  return elapsedMs / 1000 / (distanceM / 1000);
}
