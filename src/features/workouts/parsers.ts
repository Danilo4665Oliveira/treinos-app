import { ApiParseError, arr, bool, num, obj, optStr, str, type Obj } from '@/services/parse';

import {
  WEEK_DAYS,
  type WeekDay,
  type WorkoutDayDetail,
  type WorkoutExercise,
  type WorkoutPlanDetail,
  type WorkoutPlanSummary,
  type WorkoutSessionInfo,
} from './types';
import { sortDaysByWeek } from './weekDays';

function weekDay(o: Obj, path: string): WeekDay {
  const v = str(o, 'weekDay', path);
  if (!(WEEK_DAYS as readonly string[]).includes(v)) throw new ApiParseError(`${path}.weekDay`, 'um dia da semana');
  return v as WeekDay;
}

function dayBase(o: Obj, path: string) {
  return {
    id: str(o, 'id', path),
    name: str(o, 'name', path),
    weekDay: weekDay(o, path),
    isRest: bool(o, 'isRest', path),
    estimatedDurationInSeconds: num(o, 'estimatedDurationInSeconds', path),
    coverImageUrl: optStr(o, 'coverImageUrl', path),
  };
}

function exercise(v: unknown, path: string): WorkoutExercise {
  const o = obj(v, path);
  return {
    id: str(o, 'id', path),
    name: str(o, 'name', path),
    order: num(o, 'order', path),
    sets: num(o, 'sets', path),
    reps: num(o, 'reps', path),
    restTimeInSeconds: num(o, 'restTimeInSeconds', path),
  };
}

function exercises(v: unknown, path: string): WorkoutExercise[] {
  return arr(v, path)
    .map((e, i) => exercise(e, `${path}[${i}]`))
    .sort((a, b) => a.order - b.order);
}

function session(v: unknown, path: string): WorkoutSessionInfo {
  const o = obj(v, path);
  return {
    id: str(o, 'id', path),
    startedOn: optStr(o, 'startedAt', path),
    completedOn: optStr(o, 'completedAt', path),
  };
}

/** `GET /workout-plans` — planos mais recentes primeiro (ordem da API); dias na ordem da semana. */
export function parseWorkoutPlanList(v: unknown): WorkoutPlanSummary[] {
  return arr(v, 'planos').map((p, i) => {
    const path = `planos[${i}]`;
    const o = obj(p, path);
    return {
      id: str(o, 'id', path),
      name: str(o, 'name', path),
      isActive: bool(o, 'isActive', path),
      workoutDays: sortDaysByWeek(
        arr(o.workoutDays, `${path}.workoutDays`).map((d, j) => {
          const dp = `${path}.workoutDays[${j}]`;
          const od = obj(d, dp);
          return { ...dayBase(od, dp), exercises: exercises(od.exercises, `${dp}.exercises`) };
        }),
      ),
    };
  });
}

export function parseWorkoutPlan(v: unknown): WorkoutPlanDetail {
  const o = obj(v, 'plano');
  return {
    id: str(o, 'id', 'plano'),
    name: str(o, 'name', 'plano'),
    workoutDays: sortDaysByWeek(
      arr(o.workoutDays, 'plano.workoutDays').map((d, i) => {
        const dp = `plano.workoutDays[${i}]`;
        const od = obj(d, dp);
        return { ...dayBase(od, dp), exercisesCount: num(od, 'exercisesCount', dp) };
      }),
    ),
  };
}

export function parseWorkoutDay(v: unknown): WorkoutDayDetail {
  const o = obj(v, 'dia');
  return {
    ...dayBase(o, 'dia'),
    exercises: exercises(o.exercises, 'dia.exercises'),
    sessions: arr(o.sessions, 'dia.sessions').map((s, i) => session(s, `dia.sessions[${i}]`)),
  };
}

/** `POST .../sessions` → `{ userWorkoutSessionId }`. */
export function parseStartedSession(v: unknown): string {
  return str(obj(v, 'sessão'), 'userWorkoutSessionId', 'sessão');
}

/** `PATCH .../sessions/:id` → `{ id, startedAt, completedAt }` (ISO completos). */
export function parseCompletedSession(v: unknown): { id: string; startedAt: string; completedAt: string } {
  const o = obj(v, 'sessão');
  return {
    id: str(o, 'id', 'sessão'),
    startedAt: str(o, 'startedAt', 'sessão'),
    completedAt: str(o, 'completedAt', 'sessão'),
  };
}
