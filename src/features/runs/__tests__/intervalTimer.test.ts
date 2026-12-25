import {
  createIntervalTimer,
  getSnapshot,
  pause,
  remainingSecondsCeil,
  resume,
  skipPhase,
  start,
  stop,
  tick,
} from '../engine/intervalTimer';
import { buildCyclePhases } from '../engine/phases';

const T0 = 1_700_000_000_000;
// correr 10s / caminhar 5s × 2 ciclos = 30s
const phases = buildCyclePhases({ cycles: 2, runSeconds: 10, walkSeconds: 5, warmupSeconds: 0, cooldownSeconds: 0 });

describe('intervalTimer', () => {
  it('começa ocioso e passa a contar ao iniciar', () => {
    const idle = createIntervalTimer(phases);
    expect(getSnapshot(idle, T0).status).toBe('idle');
    expect(getSnapshot(idle, T0).phaseRemainingMs).toBe(10_000);

    const running = start(idle, T0);
    const snap = getSnapshot(running, T0 + 3_200);
    expect(snap.status).toBe('running');
    expect(snap.phase?.kind).toBe('run');
    expect(snap.phaseRemainingMs).toBe(6_800);
    expect(remainingSecondsCeil(snap.phaseRemainingMs)).toBe(7);
    expect(snap.totalElapsedMs).toBe(3_200);
  });

  it('troca de fase automaticamente no tempo exato', () => {
    const running = start(createIntervalTimer(phases), T0);
    const atBoundary = tick(running, T0 + 10_000);
    expect(atBoundary.phaseIndex).toBe(1);
    expect(getSnapshot(atBoundary, T0 + 10_000).phase?.kind).toBe('walk');
    expect(getSnapshot(atBoundary, T0 + 10_000).phaseRemainingMs).toBe(5_000);
  });

  it('não acumula drift com ticks atrasados/irregulares', () => {
    let state = start(createIntervalTimer(phases), T0);
    // ticks irregulares, como os de um setInterval sob carga
    for (const offset of [997, 2_013, 4_480, 9_999, 10_740, 13_002]) {
      state = tick(state, T0 + offset);
    }
    const snap = getSnapshot(state, T0 + 13_002);
    expect(snap.phase?.kind).toBe('walk');
    expect(snap.phaseElapsedMs).toBe(3_002);
    expect(snap.totalElapsedMs).toBe(13_002);
  });

  it('recalcula pelo timestamp após voltar do background (pulando várias fases)', () => {
    const running = start(createIntervalTimer(phases), T0);
    // app ficou 22s em background sem nenhum tick
    const back = tick(running, T0 + 22_000);
    expect(back.phaseIndex).toBe(2); // run do ciclo 2 (começou em 15s)
    const snap = getSnapshot(back, T0 + 22_000);
    expect(snap.phase).toEqual({ kind: 'run', durationMs: 10_000, cycle: 2 });
    expect(snap.phaseRemainingMs).toBe(3_000);
    expect(snap.totalElapsedMs).toBe(22_000);
  });

  it('finaliza ao término da última fase', () => {
    const running = start(createIntervalTimer(phases), T0);
    const done = tick(running, T0 + 60_000);
    expect(done.status).toBe('finished');
    expect(done.endedAt).toBe(T0 + 30_000);
    const snap = getSnapshot(done, T0 + 90_000);
    expect(snap.totalElapsedMs).toBe(30_000);
    expect(snap.phaseRemainingMs).toBe(0);
  });

  it('pausa congela o tempo e retomar continua de onde parou', () => {
    let state = start(createIntervalTimer(phases), T0);
    state = pause(state, T0 + 4_000);
    expect(state.status).toBe('paused');
    // 1 minuto pausado não conta
    expect(getSnapshot(state, T0 + 64_000).phaseRemainingMs).toBe(6_000);
    state = resume(state, T0 + 64_000);
    const snap = getSnapshot(state, T0 + 66_000);
    expect(snap.phaseRemainingMs).toBe(4_000);
    expect(snap.totalElapsedMs).toBe(6_000);
    // troca de fase respeita a pausa: run termina em 64s + 6s
    expect(tick(state, T0 + 69_999).phaseIndex).toBe(0);
    expect(tick(state, T0 + 70_000).phaseIndex).toBe(1);
  });

  it('pausar após uma troca de fase não vista ainda aplica o tick antes', () => {
    let state = start(createIntervalTimer(phases), T0);
    state = pause(state, T0 + 12_000);
    expect(state.phaseIndex).toBe(1);
    expect(getSnapshot(state, T0 + 50_000).phaseRemainingMs).toBe(3_000);
  });

  it('pular fase avança imediatamente e conta o tempo real gasto', () => {
    let state = start(createIntervalTimer(phases), T0);
    state = skipPhase(state, T0 + 4_000);
    expect(state.phaseIndex).toBe(1);
    const snap = getSnapshot(state, T0 + 5_000);
    expect(snap.phase?.kind).toBe('walk');
    expect(snap.phaseRemainingMs).toBe(4_000);
    expect(snap.totalElapsedMs).toBe(5_000);
  });

  it('pular logo após a fase expirar não pula a fase seguinte', () => {
    const state = start(createIntervalTimer(phases), T0);
    const skipped = skipPhase(state, T0 + 10_100); // corrida já terminou, estado ainda não atualizado
    expect(skipped.phaseIndex).toBe(1);
    expect(getSnapshot(skipped, T0 + 10_100).phaseRemainingMs).toBe(4_900);
  });

  it('pular fase enquanto pausado mantém pausado na próxima fase', () => {
    let state = start(createIntervalTimer(phases), T0);
    state = pause(state, T0 + 2_000);
    state = skipPhase(state, T0 + 3_000);
    expect(state.status).toBe('paused');
    expect(state.phaseIndex).toBe(1);
    expect(getSnapshot(state, T0 + 10_000).phaseRemainingMs).toBe(5_000);
  });

  it('pular a última fase finaliza o treino', () => {
    let state = start(createIntervalTimer(phases), T0);
    state = tick(state, T0 + 26_000); // walk do ciclo 2
    state = skipPhase(state, T0 + 26_000);
    expect(state.status).toBe('finished');
    expect(getSnapshot(state, T0 + 26_000).totalElapsedMs).toBe(26_000);
  });

  it('parar congela o tempo total decorrido', () => {
    let state = start(createIntervalTimer(phases), T0);
    state = stop(state, T0 + 12_500);
    expect(state.status).toBe('stopped');
    expect(state.endedAt).toBe(T0 + 12_500);
    expect(getSnapshot(state, T0 + 99_000).totalElapsedMs).toBe(12_500);
    // ações após parar não têm efeito
    expect(resume(state, T0 + 100_000)).toBe(state);
    expect(skipPhase(state, T0 + 100_000)).toBe(state);
  });

  it('exige ao menos uma fase', () => {
    expect(() => createIntervalTimer([])).toThrow();
  });
});
