import {
  initialStopwatch,
  pauseStopwatch,
  resumeStopwatch,
  startStopwatch,
  stopStopwatch,
  stopwatchElapsed,
} from '../engine/stopwatch';

const T0 = 1_700_000_000_000;

describe('stopwatch', () => {
  it('mede o tempo a partir do timestamp de início', () => {
    const s = startStopwatch(initialStopwatch, T0);
    expect(stopwatchElapsed(s, T0 + 61_234)).toBe(61_234);
  });

  it('desconta o tempo pausado', () => {
    let s = startStopwatch(initialStopwatch, T0);
    s = pauseStopwatch(s, T0 + 10_000);
    expect(stopwatchElapsed(s, T0 + 50_000)).toBe(10_000);
    s = resumeStopwatch(s, T0 + 50_000);
    expect(stopwatchElapsed(s, T0 + 55_000)).toBe(15_000);
  });

  it('parar congela o tempo', () => {
    let s = startStopwatch(initialStopwatch, T0);
    s = stopStopwatch(s, T0 + 30_000);
    expect(s.status).toBe('stopped');
    expect(stopwatchElapsed(s, T0 + 90_000)).toBe(30_000);
  });
});
