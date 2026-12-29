import {
  INITIAL_PACE_COACH_STATE,
  paceCoachStep,
  paceSplitPhrase,
  type PaceCoachState,
} from '../engine/paceCoach';

describe('paceSplitPhrase', () => {
  it('fala minutos e segundos', () => {
    expect(paceSplitPhrase(3, 340)).toBe('Quilômetro 3. Ritmo 5 minutos e 40 segundos por quilômetro.');
  });

  it('usa singular para 1 minuto / 1 segundo', () => {
    expect(paceSplitPhrase(1, 61)).toBe('Quilômetro 1. Ritmo 1 minuto e 1 segundo por quilômetro.');
  });

  it('omite segundos quando são zero', () => {
    expect(paceSplitPhrase(2, 300)).toBe('Quilômetro 2. Ritmo 5 minutos por quilômetro.');
  });

  it('fala só os segundos quando abaixo de 1 minuto', () => {
    expect(paceSplitPhrase(1, 45)).toBe('Quilômetro 1. Ritmo 45 segundos por quilômetro.');
  });

  it('fala 0 segundos quando o ritmo é zero após arredondar mas só o km quando inválido', () => {
    expect(paceSplitPhrase(4, null)).toBe('Quilômetro 4.');
    expect(paceSplitPhrase(4, 0)).toBe('Quilômetro 4.');
    expect(paceSplitPhrase(4, -5)).toBe('Quilômetro 4.');
  });
});

describe('paceCoachStep', () => {
  it('não anuncia antes de completar o primeiro quilômetro', () => {
    const { state, utterance } = paceCoachStep(INITIAL_PACE_COACH_STATE, 900, 300_000);
    expect(utterance).toBeNull();
    expect(state).toBe(INITIAL_PACE_COACH_STATE);
  });

  it('anuncia ao cruzar o primeiro quilômetro com o ritmo do trecho', () => {
    const { state, utterance } = paceCoachStep(INITIAL_PACE_COACH_STATE, 1_000, 330_000);
    // 1000 m em 330 s = 5:30 /km
    expect(utterance).toBe('Quilômetro 1. Ritmo 5 minutos e 30 segundos por quilômetro.');
    expect(state).toEqual({ lastKm: 1, lastElapsedMs: 330_000, lastDistanceM: 1_000 });
  });

  it('calcula o split pela diferença desde o último anúncio', () => {
    const afterKm1: PaceCoachState = { lastKm: 1, lastElapsedMs: 330_000, lastDistanceM: 1_000 };
    // +1050 m em +360 s → 360 / 1.05 ≈ 342.857 s/km → arredonda 343 → 5:43
    const { state, utterance } = paceCoachStep(afterKm1, 2_050, 690_000);
    expect(utterance).toBe('Quilômetro 2. Ritmo 5 minutos e 43 segundos por quilômetro.');
    expect(state.lastKm).toBe(2);
  });

  it('não anuncia duas vezes o mesmo quilômetro', () => {
    const afterKm1: PaceCoachState = { lastKm: 1, lastElapsedMs: 330_000, lastDistanceM: 1_000 };
    const { state, utterance } = paceCoachStep(afterKm1, 1_400, 450_000);
    expect(utterance).toBeNull();
    expect(state).toBe(afterKm1);
  });

  it('anuncia o quilômetro mais recente quando pula mais de 1 km de uma vez', () => {
    // GPS entrega um lote: salta de 0 para 2050 m.
    const { state, utterance } = paceCoachStep(INITIAL_PACE_COACH_STATE, 2_050, 700_000);
    expect(utterance).toContain('Quilômetro 2.');
    expect(state.lastKm).toBe(2);
  });

  it('anuncia só o número do km quando o trecho não acumulou distância', () => {
    // km sobe para 2, mas a distância é igual à do último anúncio (splitM = 0).
    const prev: PaceCoachState = { lastKm: 1, lastElapsedMs: 330_000, lastDistanceM: 2_000 };
    const { utterance } = paceCoachStep(prev, 2_000, 400_000);
    expect(utterance).toBe('Quilômetro 2.');
  });
});
