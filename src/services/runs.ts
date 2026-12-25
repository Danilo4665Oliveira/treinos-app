import type { RunSessionSummary } from '@/features/runs/types';

import { apiRequest } from './api';

/**
 * Persistência das sessões de corrida.
 *
 * v1: apenas em memória (client-side). A interface já está pronta para trocar
 * por `apiRunRepository` quando a API expuser um endpoint de corridas.
 */
export interface RunRepository {
  save(session: RunSessionSummary): Promise<void>;
  list(): Promise<RunSessionSummary[]>;
}

const memory: RunSessionSummary[] = [];

export const localRunRepository: RunRepository = {
  async save(session) {
    memory.unshift(session);
  },
  async list() {
    return [...memory];
  },
};

/** Implementação futura — o endpoint `/runs` ainda NÃO existe no backend. */
export const apiRunRepository: RunRepository = {
  async save(session) {
    await apiRequest('/runs', { method: 'POST', body: session });
  },
  async list() {
    const { data } = await apiRequest<RunSessionSummary[]>('/runs');
    return data;
  },
};

export const runRepository: RunRepository = localRunRepository;
