import { WEEK_DAYS, type DaySessionState, type WeekDay, type WorkoutSessionInfo } from './types';

export const weekDayLabels: Record<WeekDay, string> = {
  MONDAY: 'Segunda',
  TUESDAY: 'Terça',
  WEDNESDAY: 'Quarta',
  THURSDAY: 'Quinta',
  FRIDAY: 'Sexta',
  SATURDAY: 'Sábado',
  SUNDAY: 'Domingo',
};

export function sortDaysByWeek<T extends { weekDay: WeekDay }>(days: T[]): T[] {
  return [...days].sort((a, b) => WEEK_DAYS.indexOf(a.weekDay) - WEEK_DAYS.indexOf(b.weekDay));
}

/** Dia da semana de uma data local (Date.getDay(): 0 = domingo). */
export function weekDayOf(date: Date): WeekDay {
  return WEEK_DAYS[(date.getDay() + 6) % 7] ?? 'MONDAY';
}

/**
 * Estado do treino do dia. A API permite UMA sessão por dia de treino (409 ao iniciar de novo),
 * então basta olhar a mais relevante: concluída > em andamento.
 */
export function daySessionState(sessions: readonly WorkoutSessionInfo[]): DaySessionState {
  const done = sessions.find((s) => s.completedOn);
  if (done?.completedOn) return { kind: 'completed', sessionId: done.id, completedOn: done.completedOn };
  const open = sessions[0];
  if (open) return { kind: 'inProgress', sessionId: open.id, startedOn: open.startedOn };
  return { kind: 'notStarted' };
}

/** `2026-12-25` → `25/12/2026` (sem passar por Date, para não mudar de dia com o fuso). */
export function formatIsoDate(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : isoDate;
}

/** 90 → "1min 30s"; 60 → "1min"; 45 → "45s". */
export function formatRest(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const min = Math.floor(s / 60);
  const rest = s % 60;
  if (min === 0) return `${rest}s`;
  return rest === 0 ? `${min}min` : `${min}min ${rest}s`;
}

/** Duração estimada: 3600 → "1h"; 4500 → "1h 15min"; 2700 → "45 min". */
export function formatEstimatedDuration(seconds: number): string {
  const totalMin = Math.max(1, Math.round(seconds / 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h}h` : `${h}h ${m}min`;
}
