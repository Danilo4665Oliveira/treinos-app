import {
  bandLabel,
  coachStep,
  COACH_PHRASES,
  DEFAULT_COACH_OPTIONS,
  INITIAL_COACH_STATE,
  relationFor,
  type CoachOptions,
  type ZoneBand,
} from '../engine/zoneCoach';

const BAND: ZoneBand = { min: 2, max: 3 };
const OPTS: CoachOptions = { enterStableMs: 4_000, repeatMs: 25_000 };

describe('relationFor', () => {
  it('classifica abaixo, dentro e acima da faixa', () => {
    expect(relationFor(0, BAND)).toBe('below'); // abaixo da Z1
    expect(relationFor(1, BAND)).toBe('below');
    expect(relationFor(2, BAND)).toBe('in');
    expect(relationFor(3, BAND)).toBe('in');
    expect(relationFor(4, BAND)).toBe('above');
    expect(relationFor(5, BAND)).toBe('above');
  });

  it('sem leitura (null) não tem relação', () => {
    expect(relationFor(null, BAND)).toBeNull();
  });
});

describe('coachStep', () => {
  it('sem leitura fica quieto e preserva o estado', () => {
    const step = coachStep(INITIAL_COACH_STATE, null, 1_000, OPTS);
    expect(step.utterance).toBeNull();
    expect(step.state).toBe(INITIAL_COACH_STATE);
  });

  it('não anuncia antes de estabilizar', () => {
    const first = coachStep(INITIAL_COACH_STATE, 'below', 0, OPTS);
    expect(first.utterance).toBeNull();
    const second = coachStep(first.state, 'below', 3_999, OPTS);
    expect(second.utterance).toBeNull();
  });

  it('anuncia a relação depois de estável', () => {
    const first = coachStep(INITIAL_COACH_STATE, 'below', 0, OPTS);
    const stable = coachStep(first.state, 'below', 4_000, OPTS);
    expect(stable.utterance).toBe(COACH_PHRASES.below);
    expect(stable.state.announced).toBe('below');
    expect(stable.state.lastSpokenAt).toBe(4_000);
  });

  it('ignora oscilação curta na borda (anti-flapping)', () => {
    // Fica "below" estável e anuncia.
    let s = coachStep(INITIAL_COACH_STATE, 'below', 0, OPTS).state;
    s = coachStep(s, 'below', 4_000, OPTS).state;
    // Pula para "in" por 1s e volta para "below": o "in" nunca estabiliza.
    const blip = coachStep(s, 'in', 4_500, OPTS);
    expect(blip.utterance).toBeNull();
    const back = coachStep(blip.state, 'below', 5_000, OPTS);
    expect(back.utterance).toBeNull();
    expect(back.state.announced).toBe('below');
  });

  it('relembra quando continua fora da zona após repeatMs', () => {
    let s = coachStep(INITIAL_COACH_STATE, 'above', 0, OPTS).state;
    const firstTalk = coachStep(s, 'above', 4_000, OPTS);
    expect(firstTalk.utterance).toBe(COACH_PHRASES.above);
    s = firstTalk.state;
    // Antes do intervalo: quieto.
    const soon = coachStep(s, 'above', 10_000, OPTS);
    expect(soon.utterance).toBeNull();
    // Passou o repeatMs desde a última fala (4000 + 25000).
    const remind = coachStep(soon.state, 'above', 29_000, OPTS);
    expect(remind.utterance).toBe(COACH_PHRASES.above);
  });

  it('não fica repetindo quando está na zona', () => {
    let s = coachStep(INITIAL_COACH_STATE, 'in', 0, OPTS).state;
    const talk = coachStep(s, 'in', 4_000, OPTS);
    expect(talk.utterance).toBe(COACH_PHRASES.in);
    s = talk.state;
    const later = coachStep(s, 'in', 60_000, OPTS);
    expect(later.utterance).toBeNull();
  });

  it('anuncia a troca de fora para dentro da zona', () => {
    let s = coachStep(INITIAL_COACH_STATE, 'below', 0, OPTS).state;
    s = coachStep(s, 'below', 4_000, OPTS).state;
    // Entra na zona e estabiliza.
    s = coachStep(s, 'in', 4_000, OPTS).state;
    const entered = coachStep(s, 'in', 8_000, OPTS);
    expect(entered.utterance).toBe(COACH_PHRASES.in);
    expect(entered.state.announced).toBe('in');
  });

  it('usa as opções padrão quando não informadas', () => {
    expect(DEFAULT_COACH_OPTIONS.enterStableMs).toBeGreaterThan(0);
    const first = coachStep(INITIAL_COACH_STATE, 'below', 0);
    const stable = coachStep(first.state, 'below', DEFAULT_COACH_OPTIONS.enterStableMs);
    expect(stable.utterance).toBe(COACH_PHRASES.below);
  });
});

describe('bandLabel', () => {
  it('formata zona única e faixa', () => {
    expect(bandLabel({ min: 2, max: 2 })).toBe('Z2');
    expect(bandLabel({ min: 2, max: 3 })).toBe('Z2–Z3');
    expect(bandLabel({ min: 1, max: 5 })).toBe('Z1–Z5');
  });
});
