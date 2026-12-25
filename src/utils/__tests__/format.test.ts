import { formatDuration, formatPace, formatSecondsLabel, parseDistanceKm } from '@/utils/format';

describe('format', () => {
  it('formatDuration', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(65_900)).toBe('01:05');
    expect(formatDuration(65_100, { roundUp: true })).toBe('01:06');
    expect(formatDuration(3_725_000)).toBe('1:02:05');
  });

  it('formatSecondsLabel', () => {
    expect(formatSecondsLabel(45)).toBe('45 s');
    expect(formatSecondsLabel(120)).toBe('2 min');
    expect(formatSecondsLabel(90)).toBe('1 min 30 s');
  });

  it('formatPace', () => {
    expect(formatPace(25 * 60_000, 5)).toBe('5:00 /km');
    expect(formatPace(0, 5)).toBe('--');
  });

  it('parseDistanceKm aceita vírgula e rejeita inválidos', () => {
    expect(parseDistanceKm('7,5')).toBe(7.5);
    expect(parseDistanceKm('21.097')).toBe(21.1);
    expect(parseDistanceKm('0')).toBeNull();
    expect(parseDistanceKm('abc')).toBeNull();
    expect(parseDistanceKm('')).toBeNull();
  });
});
