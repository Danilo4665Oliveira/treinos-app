import { addGpsPoint, createGpsTrack, type GpsPoint, type GpsTrack } from '../engine/gpsTrack';
import {
  compactRoute,
  createRoute,
  expandRoute,
  routePointCount,
  routeRegion,
  simplifyPath,
  updateRoute,
  type LatLng,
  type Route,
} from '../engine/route';

const BASE = { latitude: -23.55, longitude: -46.63 };
const DEG_PER_M = 1 / 111_320;
/** Ponto `northM` metros ao norte da base, `t` segundos depois. */
const pt = (northM: number, t: number, eastM = 0): GpsPoint => ({
  latitude: BASE.latitude + northM * DEG_PER_M,
  longitude: BASE.longitude + (eastM * DEG_PER_M) / Math.cos((BASE.latitude * Math.PI) / 180),
  accuracy: 5,
  at: t * 1000,
});

function feed(points: GpsPoint[], counting: (i: number) => boolean = () => true): Route {
  let track: GpsTrack = createGpsTrack();
  let route = createRoute();
  points.forEach((p, i) => {
    const next = addGpsPoint(track, p, counting(i));
    route = updateRoute(route, track, next);
    track = next;
  });
  return route;
}

describe('updateRoute', () => {
  it('liga os pontos contados num segmento, começando pela âncora', () => {
    const route = feed([pt(0, 0), pt(10, 3), pt(20, 6), pt(30, 9)]);
    expect(route.segments).toHaveLength(1);
    expect(route.segments[0]).toHaveLength(4);
    expect(route.open).toBe(true);
  });

  it('pausa fecha o segmento e a retomada abre outro', () => {
    const route = feed([pt(0, 0), pt(10, 3), pt(20, 6), pt(200, 60), pt(210, 63), pt(220, 66)], (i) => i !== 3);
    expect(route.segments).toHaveLength(2);
    expect(route.segments[0]).toHaveLength(3);
    expect(route.segments[1]?.[0]?.latitude).toBeCloseTo(pt(200, 60).latitude, 8);
    expect(route.segments[1]).toHaveLength(3);
  });

  it('ignora pontos descartados (precisão ruim / saltos)', () => {
    const bad = { ...pt(15, 4), accuracy: 80 };
    const jump = pt(5_000, 7);
    const route = feed([pt(0, 0), pt(10, 3), bad, jump, pt(20, 8)]);
    expect(routePointCount(route.segments)).toBe(3);
  });

  it('sem passos contados não cria segmento', () => {
    expect(feed([pt(0, 0)]).segments).toEqual([]);
  });
});

describe('simplifyPath', () => {
  const line: LatLng[] = Array.from({ length: 50 }, (_, i) => pt(i * 10, i));

  it('reta vira só as pontas', () => {
    const s = simplifyPath(line, 2);
    expect(s).toHaveLength(2);
    expect(s[0]).toEqual(line[0]);
    expect(s[1]).toEqual(line[49]);
  });

  it('mantém as curvas maiores que a tolerância', () => {
    const corner = [pt(0, 0), pt(50, 5), pt(100, 10), pt(100, 15, 50), pt(100, 20, 100)];
    expect(simplifyPath(corner, 2)).toEqual([corner[0], corner[2], corner[4]]);
  });

  it('remove ruído menor que a tolerância', () => {
    const noisy = line.map((p, i) => pt(i * 10, i, i % 2 ? 1.5 : -1.5));
    expect(simplifyPath(noisy, 4).length).toBeLessThanOrEqual(3);
    expect(simplifyPath(noisy, 1).length).toBeGreaterThan(40);
  });

  it('caminhos com até 2 pontos ficam iguais', () => {
    expect(simplifyPath([], 5)).toEqual([]);
    expect(simplifyPath(line.slice(0, 2), 5)).toEqual(line.slice(0, 2));
  });
});

describe('compactRoute', () => {
  it('arredonda para 5 casas e descarta segmentos curtos', () => {
    const r = compactRoute([[pt(0, 0)], [pt(0, 0), pt(100, 10, 30)]]);
    expect(r).toHaveLength(1);
    for (const [lat, lng] of r[0]!) {
      expect(Math.round(lat * 1e5) / 1e5).toBe(lat);
      expect(Math.round(lng * 1e5) / 1e5).toBe(lng);
    }
  });

  it('respeita o limite de pontos aumentando a tolerância', () => {
    const zigzag = Array.from({ length: 5_000 }, (_, i) => pt(i * 5, i, (i % 2) * 30));
    const r = compactRoute([zigzag], { maxPoints: 200 });
    expect(routePointCount(r)).toBeLessThanOrEqual(200);
    expect(routePointCount(r)).toBeGreaterThanOrEqual(2);
  });

  it('expandRoute volta ao formato do mapa', () => {
    expect(
      expandRoute([
        [
          [1, 2],
          [3, 4],
        ],
      ]),
    ).toEqual([
      [
        { latitude: 1, longitude: 2 },
        { latitude: 3, longitude: 4 },
      ],
    ]);
  });
});

describe('routeRegion', () => {
  it('centraliza e enquadra todos os segmentos com margem', () => {
    const r = routeRegion([[{ latitude: 0, longitude: 0 }], [{ latitude: 0.02, longitude: 0.04 }]], 1.5)!;
    expect(r.latitude).toBeCloseTo(0.01);
    expect(r.longitude).toBeCloseTo(0.02);
    expect(r.latitudeDelta).toBeCloseTo(0.03);
    expect(r.longitudeDelta).toBeCloseTo(0.06);
  });

  it('usa zoom mínimo para trajetos minúsculos e null sem pontos', () => {
    expect(routeRegion([[BASE]])?.latitudeDelta).toBe(0.003);
    expect(routeRegion([])).toBeNull();
  });
});
