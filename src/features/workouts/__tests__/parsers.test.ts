import { ApiParseError } from '@/services/parse';

import {
  parseCompletedSession,
  parseStartedSession,
  parseWorkoutDay,
  parseWorkoutPlan,
  parseWorkoutPlanList,
} from '../parsers';

// Respostas reais da bootcamp-treinos-api.
const LIST = [
  {
    id: 'd5cba428-2671-403e-aad3-78192b319f1e',
    name: 'Hipertrofia A/B',
    isActive: true,
    workoutDays: [
      {
        id: '3ed40212-175e-4281-ad73-7b9bd57fa8df',
        name: 'Descanso',
        weekDay: 'SUNDAY',
        isRest: true,
        estimatedDurationInSeconds: 1,
        exercises: [],
      },
      {
        id: '63df13d9-0842-4c1c-9577-21cdab15de8a',
        name: 'Peito e tríceps',
        weekDay: 'MONDAY',
        isRest: false,
        estimatedDurationInSeconds: 3600,
        coverImageUrl: 'https://example.com/peito.jpg',
        exercises: [
          { id: 'e2', order: 1, name: 'Supino reto', sets: 4, reps: 10, restTimeInSeconds: 90 },
          { id: 'e1', order: 0, name: 'Crucifixo', sets: 3, reps: 12, restTimeInSeconds: 60 },
        ],
      },
    ],
  },
];

const DAY = {
  id: '63df13d9-0842-4c1c-9577-21cdab15de8a',
  name: 'Peito e tríceps',
  isRest: false,
  estimatedDurationInSeconds: 3600,
  weekDay: 'MONDAY',
  exercises: [
    { id: 'e2', name: 'Supino reto', order: 1, workoutDayId: 'd', sets: 4, reps: 10, restTimeInSeconds: 90 },
    { id: 'e1', name: 'Crucifixo', order: 0, workoutDayId: 'd', sets: 3, reps: 12, restTimeInSeconds: 60 },
  ],
  sessions: [{ id: 's1', workoutDayId: 'd', startedAt: '2026-12-25' }],
};

describe('parseWorkoutPlanList', () => {
  it('ordena dias pela semana e exercícios pela ordem', () => {
    const plan = parseWorkoutPlanList(LIST)[0]!;
    expect(plan.isActive).toBe(true);
    expect(plan.workoutDays.map((d) => d.weekDay)).toEqual(['MONDAY', 'SUNDAY']);
    expect(plan.workoutDays[0]!.exercises.map((e) => e.name)).toEqual(['Crucifixo', 'Supino reto']);
    expect(plan.workoutDays[0]!.coverImageUrl).toBe('https://example.com/peito.jpg');
    expect(plan.workoutDays[1]!.coverImageUrl).toBeNull();
  });

  it('lista vazia é válida', () => {
    expect(parseWorkoutPlanList([])).toEqual([]);
  });

  it('recusa dia da semana desconhecido e aponta o campo', () => {
    const bad = [{ ...LIST[0], workoutDays: [{ ...LIST[0]!.workoutDays[0]!, weekDay: 'FUNDAY' }] }];
    expect(() => parseWorkoutPlanList(bad)).toThrow('planos[0].workoutDays[0].weekDay');
  });

  it('recusa resposta que não é lista', () => {
    expect(() => parseWorkoutPlanList({ error: 'x' })).toThrow(ApiParseError);
  });
});

describe('parseWorkoutPlan', () => {
  it('lê os dias com a contagem de exercícios', () => {
    const plan = parseWorkoutPlan({
      id: 'p',
      name: 'Plano',
      workoutDays: [
        {
          id: 'b',
          weekDay: 'FRIDAY',
          name: 'Pernas',
          isRest: false,
          estimatedDurationInSeconds: 2700,
          exercisesCount: 5,
        },
        {
          id: 'a',
          weekDay: 'TUESDAY',
          name: 'Costas',
          isRest: false,
          estimatedDurationInSeconds: 3000,
          exercisesCount: 4,
        },
      ],
    });
    expect(plan.workoutDays.map((d) => [d.id, d.exercisesCount])).toEqual([
      ['a', 4],
      ['b', 5],
    ]);
  });

  it('recusa contagem ausente', () => {
    expect(() =>
      parseWorkoutPlan({
        id: 'p',
        name: 'Plano',
        workoutDays: [{ id: 'a', weekDay: 'TUESDAY', name: 'Costas', isRest: false, estimatedDurationInSeconds: 1 }],
      }),
    ).toThrow('plano.workoutDays[0].exercisesCount');
  });
});

describe('parseWorkoutDay', () => {
  it('lê exercícios ordenados e sessões com datas YYYY-MM-DD', () => {
    const day = parseWorkoutDay(DAY);
    expect(day.exercises.map((e) => e.id)).toEqual(['e1', 'e2']);
    expect(day.sessions).toEqual([{ id: 's1', startedOn: '2026-12-25', completedOn: null }]);
  });
});

describe('sessões', () => {
  it('lê o início e a conclusão', () => {
    expect(parseStartedSession({ userWorkoutSessionId: 's1' })).toBe('s1');
    expect(
      parseCompletedSession({
        id: 's1',
        startedAt: '2026-12-25T20:40:10.586Z',
        completedAt: '2026-12-25T20:40:10.000Z',
      }),
    ).toEqual({ id: 's1', startedAt: '2026-12-25T20:40:10.586Z', completedAt: '2026-12-25T20:40:10.000Z' });
    expect(() => parseStartedSession({})).toThrow('sessão.userWorkoutSessionId');
  });
});
