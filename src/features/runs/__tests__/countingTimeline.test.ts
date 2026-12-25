import { countingAt, recordCounting, resumedBetween, type CountingChange } from '../engine/countingTimeline';

// início em 10, pausa em 20, retomada em 30
let log: CountingChange[] = [];
log = recordCounting(log, false, 0);
log = recordCounting(log, true, 10);
log = recordCounting(log, true, 15);
log = recordCounting(log, false, 20);
log = recordCounting(log, true, 30);

describe('countingTimeline', () => {
  it('registra só mudanças de estado', () => {
    expect(log).toEqual([
      { at: 10, counting: true },
      { at: 20, counting: false },
      { at: 30, counting: true },
    ]);
  });

  it('countingAt usa o estado no instante da captura', () => {
    expect(countingAt(log, 5)).toBe(false);
    expect(countingAt(log, 10)).toBe(true);
    expect(countingAt(log, 19)).toBe(true);
    expect(countingAt(log, 25)).toBe(false);
    expect(countingAt(log, 31)).toBe(true);
    expect(countingAt([], 100)).toBe(false);
  });

  it('resumedBetween detecta início/retomada entre a âncora e o ponto', () => {
    expect(resumedBetween(log, 5, 12)).toBe(true);
    expect(resumedBetween(log, 12, 19)).toBe(false);
    expect(resumedBetween(log, 18, 32)).toBe(true);
    expect(resumedBetween(log, 30, 40)).toBe(false);
  });
});
