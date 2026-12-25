export const WEEK_DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'] as const;
export type WeekDay = (typeof WEEK_DAYS)[number];

export interface WorkoutExercise {
  id: string;
  name: string;
  order: number;
  sets: number;
  reps: number;
  restTimeInSeconds: number;
}

interface WorkoutDayBase {
  id: string;
  name: string;
  weekDay: WeekDay;
  isRest: boolean;
  estimatedDurationInSeconds: number;
  coverImageUrl: string | null;
}

/** Item de `GET /workout-plans`. */
export interface WorkoutPlanSummary {
  id: string;
  name: string;
  isActive: boolean;
  workoutDays: (WorkoutDayBase & { exercises: WorkoutExercise[] })[];
}

/** `GET /workout-plans/:id`. */
export interface WorkoutPlanDetail {
  id: string;
  name: string;
  workoutDays: (WorkoutDayBase & { exercisesCount: number })[];
}

/** Sessão de treino do dia; a API devolve as datas como `YYYY-MM-DD` (UTC). */
export interface WorkoutSessionInfo {
  id: string;
  startedOn: string | null;
  completedOn: string | null;
}

/** `GET /workout-plans/:id/days/:dayId`. */
export interface WorkoutDayDetail extends WorkoutDayBase {
  exercises: WorkoutExercise[];
  sessions: WorkoutSessionInfo[];
}

export type DaySessionState =
  | { kind: 'notStarted' }
  | { kind: 'inProgress'; sessionId: string; startedOn: string | null }
  | { kind: 'completed'; sessionId: string; completedOn: string };
