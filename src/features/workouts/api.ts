import { apiRequest } from '@/services/api';

import {
  parseCompletedSession,
  parseStartedSession,
  parseWorkoutDay,
  parseWorkoutPlan,
  parseWorkoutPlanList,
} from './parsers';

const id = encodeURIComponent;
const dayPath = (planId: string, dayId: string) => `/workout-plans/${id(planId)}/days/${id(dayId)}`;

export async function listWorkoutPlans() {
  const { data } = await apiRequest('/workout-plans');
  return parseWorkoutPlanList(data);
}

export async function getWorkoutPlan(planId: string) {
  const { data } = await apiRequest(`/workout-plans/${id(planId)}`);
  return parseWorkoutPlan(data);
}

export async function getWorkoutDay(planId: string, dayId: string) {
  const { data } = await apiRequest(dayPath(planId, dayId));
  return parseWorkoutDay(data);
}

/** Inicia a sessão de treino do dia (sem corpo). 409 se já houver sessão; 422 se o plano não estiver ativo. */
export async function startWorkoutSession(planId: string, dayId: string) {
  const { data } = await apiRequest(`${dayPath(planId, dayId)}/sessions`, { method: 'POST' });
  return parseStartedSession(data);
}

export async function completeWorkoutSession(planId: string, dayId: string, sessionId: string, at = new Date()) {
  const { data } = await apiRequest(`${dayPath(planId, dayId)}/sessions/${id(sessionId)}`, {
    method: 'PATCH',
    body: { completedAt: at.toISOString() },
  });
  return parseCompletedSession(data);
}
