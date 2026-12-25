import {
  addGpsPoint,
  averagePaceSecPerKm,
  createGpsTrack,
  currentPaceSecPerKm,
  haversineMeters,
  MAX_ACCURACY_M,
  PACE_STALE_MS,
  type GpsPoint,
} from '../engine/gpsTrack';

const T0 = 1_700_000_000_000;
const LAT0 = -23.55;
const LON0 = -46.63;
/** Graus de latitude por metro (~1/111.195 km). */
const DEG_PER_M = 1 / 111_195;

/** Ponto `m` metros ao norte de (LAT0, LON0), `s` segundos após T0. */
const north = (m: number, s: number, accuracy: number | null = 5): GpsPoint => ({
  latitude: LAT0 + m * DEG_PER_M,
  longitude: LON0,
  accuracy,
  at: T0 + s * 1000,
});

const feed = (points: GpsPoint[], counting = true) =>
  points.reduce((track, p) => addGpsPoint(track, p, counting), createGpsTrack());

describe('haversineMeters', () => {
  it('1 grau de latitude ≈ 111,2 km', () => {
    expect(haversineMeters({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 })).toBeCloseTo(111_195, -1);
  });

  it('distância conhecida (Av. Paulista ~ 1 km em longitude perto de -23,56°)', () => {
    const d = haversineMeters({ latitude: -23.5614, longitude: -46.6559 }, { latitude: -23.5614, longitude: -46.6461 });
    expect(d).toBeGreaterThan(990);
    expect(d).toBeLessThan(1010);
  });

  it('é simétrica e zero no mesmo ponto', () => {
    const a = north(0, 0);
    const b = north(250, 0);
    expect(haversineMeters(a, a)).toBe(0);
    expect(haversineMeters(a, b)).toBeCloseTo(haversineMeters(b, a), 6);
  });
});

describe('addGpsPoint', () => {
  it('acumula a distância entre pontos válidos', () => {
    const track = feed([north(0, 0), north(10, 3), north(20, 6), north(30, 9)]);
    expect(track.distanceM).toBeCloseTo(30, 0);
    expect(track.acceptedPoints).toBe(3);
  });

  it('descarta pontos com precisão ruim ou ausente', () => {
    const track = feed([north(0, 0), north(10, 3, MAX_ACCURACY_M + 1), north(20, 6, null), north(30, 9)]);
    expect(track.distanceM).toBeCloseTo(30, 0);
    expect(track.acceptedPoints).toBe(1);
  });

  it('ignora tremor parado, mas soma passos pequenos quando acumulam', () => {
    const jitter = feed([north(0, 0), north(1, 1), north(-1, 2), north(1.5, 3), north(0.5, 4)]);
    expect(jitter.distanceM).toBe(0);

    const slow = feed([north(0, 0), north(2, 2), north(4, 4)]);
    expect(slow.distanceM).toBeCloseTo(4, 0);
  });

  it('descarta saltos (velocidade impossível) e segue da âncora anterior', () => {
    const track = feed([north(0, 0), north(10, 3), north(500, 4), north(20, 6)]);
    expect(track.distanceM).toBeCloseTo(20, 0);
  });

  it('reancora sem somar distância após vários saltos seguidos', () => {
    const track = feed([north(0, 0), north(1000, 1), north(1010, 4), north(1020, 7), north(1030, 10)]);
    // 3 descartes seguidos → âncora em 1020 m sem somar; depois soma 10 m.
    expect(track.distanceM).toBeCloseTo(10, 0);
  });

  it('com a corrida pausada só reancora: deslocamento na pausa não conta', () => {
    let track = feed([north(0, 0), north(10, 3)]);
    track = addGpsPoint(track, north(200, 60), false);
    track = addGpsPoint(track, north(210, 63), true);
    expect(track.distanceM).toBeCloseTo(20, 0);
  });

  it('ignora pontos fora de ordem ou repetidos', () => {
    const track = feed([north(0, 0), north(10, 3), north(5, 2), north(10, 3)]);
    expect(track.distanceM).toBeCloseTo(10, 0);
  });
});

describe('ritmo', () => {
  // 3 m/s ≈ 5:33 /km
  const steady = Array.from({ length: 21 }, (_, i) => north(i * 6, i * 2));

  it('ritmo atual pela janela móvel', () => {
    const track = feed(steady);
    const pace = currentPaceSecPerKm(track, T0 + 40_000);
    expect(pace).not.toBeNull();
    expect(pace!).toBeCloseTo(1000 / 3, 0);
  });

  it('a janela suaviza: só os últimos 30 s entram no ritmo atual', () => {
    // 60 s a 2 m/s e depois 30 s a 4 m/s.
    const slow = Array.from({ length: 31 }, (_, i) => north(i * 4, i * 2));
    const fast = Array.from({ length: 15 }, (_, i) => north(120 + (i + 1) * 8, 60 + (i + 1) * 2));
    const track = feed([...slow, ...fast]);
    expect(currentPaceSecPerKm(track, T0 + 90_000)!).toBeCloseTo(250, -1);
  });

  it('sem dados suficientes ou sem pontos recentes → null', () => {
    expect(currentPaceSecPerKm(feed([north(0, 0), north(5, 2)]), T0 + 2_000)).toBeNull();
    const track = feed(steady);
    expect(currentPaceSecPerKm(track, T0 + 40_000 + PACE_STALE_MS + 1)).toBeNull();
  });

  it('pausa zera a janela do ritmo atual', () => {
    const track = addGpsPoint(feed(steady), north(130, 45), false);
    expect(currentPaceSecPerKm(track, T0 + 45_000)).toBeNull();
  });

  it('ritmo médio = tempo / distância', () => {
    expect(averagePaceSecPerKm(25 * 60_000, 5_000)).toBe(300);
    expect(averagePaceSecPerKm(60_000, 5)).toBeNull();
    expect(averagePaceSecPerKm(0, 1_000)).toBeNull();
  });
});
