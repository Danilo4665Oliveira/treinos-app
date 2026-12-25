import {
  daySessionState,
  formatEstimatedDuration,
  formatIsoDate,
  formatRest,
  sortDaysByWeek,
  weekDayOf,
} from '../weekDays';

describe('dias da semana', () => {
  it('ordena de segunda a domingo', () => {
    const days = [{ weekDay: 'SUNDAY' as const }, { weekDay: 'WEDNESDAY' as const }, { weekDay: 'MONDAY' as const }];
    expect(sortDaysByWeek(days).map((d) => d.weekDay)).toEqual(['MONDAY', 'WEDNESDAY', 'SUNDAY']);
  });

  it('converte Date.getDay() (domingo = 0)', () => {
    expect(weekDayOf(new Date(2026, 11, 27))).toBe('SUNDAY');
    expect(weekDayOf(new Date(2026, 11, 28))).toBe('MONDAY');
  });
});

describe('daySessionState', () => {
  it('sem sessão: não iniciado', () => {
    expect(daySessionState([])).toEqual({ kind: 'notStarted' });
  });

  it('sessão aberta: em andamento', () => {
    expect(daySessionState([{ id: 's1', startedOn: '2026-12-25', completedOn: null }])).toEqual({
      kind: 'inProgress',
      sessionId: 's1',
      startedOn: '2026-12-25',
    });
  });

  it('sessão concluída prevalece', () => {
    expect(
      daySessionState([
        { id: 's0', startedOn: '2026-12-24', completedOn: null },
        { id: 's1', startedOn: '2026-12-25', completedOn: '2026-12-25' },
      ]),
    ).toEqual({ kind: 'completed', sessionId: 's1', completedOn: '2026-12-25' });
  });
});

describe('formatação', () => {
  it('datas da API sem mudar de dia pelo fuso', () => {
    expect(formatIsoDate('2026-12-25')).toBe('25/12/2026');
    expect(formatIsoDate('ontem')).toBe('ontem');
  });

  it('descanso entre séries', () => {
    expect(formatRest(45)).toBe('45s');
    expect(formatRest(60)).toBe('1min');
    expect(formatRest(90)).toBe('1min 30s');
  });

  it('duração estimada', () => {
    expect(formatEstimatedDuration(2700)).toBe('45 min');
    expect(formatEstimatedDuration(3600)).toBe('1h');
    expect(formatEstimatedDuration(4500)).toBe('1h 15min');
    expect(formatEstimatedDuration(1)).toBe('1 min');
  });
});
