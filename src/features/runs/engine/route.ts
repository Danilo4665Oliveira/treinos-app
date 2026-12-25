import type { GpsPoint, GpsTrack } from './gpsTrack';

/**
 * Trajeto da corrida — módulo puro (sem React/Expo).
 *
 * O trajeto é uma lista de segmentos: cada pausa ou reancoragem do GPS fecha o
 * segmento atual, para o mapa não ligar com uma reta o trecho não medido.
 */
export interface LatLng {
  latitude: number;
  longitude: number;
}

export interface Route {
  segments: LatLng[][];
  /** O último segmento ainda recebe pontos (a âncora atual é o fim dele). */
  open: boolean;
}

/** Formato compacto salvo no histórico: segmentos de pares [lat, lng]. */
export type StoredRoute = [number, number][][];

export const ROUTE_TOLERANCE_M = 4;
export const MAX_STORED_ROUTE_POINTS = 1_500;
const COORD_DECIMALS = 5;

export function createRoute(): Route {
  return { segments: [], open: false };
}

const toLatLng = (p: GpsPoint): LatLng => ({ latitude: p.latitude, longitude: p.longitude });

/**
 * Atualiza o trajeto a partir da transição do rastreio `prev → next`
 * (resultado de `addGpsPoint`): um passo contado estende o segmento; uma
 * reancoragem (pausa, salto, primeiro ponto) fecha o segmento atual.
 */
export function updateRoute(route: Route, prev: GpsTrack, next: GpsTrack): Route {
  if (next.anchor === prev.anchor || next.anchor === null) return route;
  if (next.distanceM > prev.distanceM && prev.anchor !== null) {
    const point = toLatLng(next.anchor);
    const last = route.segments[route.segments.length - 1];
    if (route.open && last) {
      return { segments: [...route.segments.slice(0, -1), [...last, point]], open: true };
    }
    return { segments: [...route.segments, [toLatLng(prev.anchor), point]], open: true };
  }
  return route.open ? { ...route, open: false } : route;
}

export function routePointCount(segments: readonly (readonly unknown[])[]): number {
  return segments.reduce((n, s) => n + s.length, 0);
}

/** Projeção equirretangular local (metros) — suficiente para as distâncias de uma corrida. */
function project(p: LatLng, refLat: number): { x: number; y: number } {
  const mPerDeg = 111_320;
  return { x: p.longitude * mPerDeg * Math.cos((refLat * Math.PI) / 180), y: p.latitude * mPerDeg };
}

function perpendicularDistanceM(p: LatLng, a: LatLng, b: LatLng): number {
  const ref = a.latitude;
  const P = project(p, ref);
  const A = project(a, ref);
  const B = project(b, ref);
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(P.x - A.x, P.y - A.y);
  const t = Math.max(0, Math.min(1, ((P.x - A.x) * dx + (P.y - A.y) * dy) / len2));
  return Math.hypot(P.x - (A.x + t * dx), P.y - (A.y + t * dy));
}

/** Douglas–Peucker iterativo: remove pontos a menos de `toleranceM` da reta entre os vizinhos mantidos. */
export function simplifyPath(points: readonly LatLng[], toleranceM: number): LatLng[] {
  if (points.length <= 2) return [...points];
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    let maxD = -1;
    let idx = -1;
    for (let i = start + 1; i < end; i++) {
      const d = perpendicularDistanceM(points[i]!, points[start]!, points[end]!);
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (idx !== -1 && maxD > toleranceM) {
      keep[idx] = true;
      stack.push([start, idx], [idx, end]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

const round = (v: number) => Math.round(v * 10 ** COORD_DECIMALS) / 10 ** COORD_DECIMALS;

/**
 * Prepara o trajeto para o histórico: simplifica cada segmento (dobrando a
 * tolerância até caber em `maxPoints`), arredonda as coordenadas (~1 m) e
 * descarta segmentos com menos de 2 pontos.
 */
export function compactRoute(
  segments: readonly LatLng[][],
  { toleranceM = ROUTE_TOLERANCE_M, maxPoints = MAX_STORED_ROUTE_POINTS } = {},
): StoredRoute {
  let tolerance = toleranceM;
  let simplified = segments.map((s) => simplifyPath(s, tolerance));
  while (routePointCount(simplified) > maxPoints && tolerance < 1_000) {
    tolerance *= 2;
    simplified = segments.map((s) => simplifyPath(s, tolerance));
  }
  return simplified
    .map((s) => s.map((p): [number, number] => [round(p.latitude), round(p.longitude)]))
    .filter((s) => s.length >= 2);
}

export function expandRoute(route: StoredRoute): LatLng[][] {
  return route.map((s) => s.map(([latitude, longitude]) => ({ latitude, longitude })));
}

export interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

/** Região que enquadra todo o trajeto, com margem; `null` sem pontos. */
export function routeRegion(segments: readonly LatLng[][], padding = 1.3, minDelta = 0.003): MapRegion | null {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const s of segments) {
    for (const p of s) {
      minLat = Math.min(minLat, p.latitude);
      maxLat = Math.max(maxLat, p.latitude);
      minLng = Math.min(minLng, p.longitude);
      maxLng = Math.max(maxLng, p.longitude);
    }
  }
  if (minLat === Infinity) return null;
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * padding, minDelta),
    longitudeDelta: Math.max((maxLng - minLng) * padding, minDelta),
  };
}
