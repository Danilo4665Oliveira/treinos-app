import AsyncStorage from '@react-native-async-storage/async-storage';

import { createLocalRunRepository, type RunRepository } from '@/features/runs/history/runHistoryRepository';
import type { StoredRun } from '@/features/runs/types';

import { ApiError, apiRequest } from './api';

export type { RunRepository } from '@/features/runs/history/runHistoryRepository';

/** Histórico salvo no aparelho (AsyncStorage). */
export const localRunRepository: RunRepository = createLocalRunRepository(AsyncStorage);

/** Implementação futura — os endpoints `/runs` ainda NÃO existem no backend. */
export const apiRunRepository: RunRepository = {
  async save(session) {
    const { data } = await apiRequest<StoredRun>('/runs', { method: 'POST', body: session });
    return data;
  },
  async list() {
    const { data } = await apiRequest<StoredRun[]>('/runs');
    return data;
  },
  async get(id) {
    try {
      const { data } = await apiRequest<StoredRun>(`/runs/${encodeURIComponent(id)}`);
      return data;
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }
  },
  async remove(id) {
    await apiRequest(`/runs/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};

export const runRepository: RunRepository = localRunRepository;
