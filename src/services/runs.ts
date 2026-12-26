import AsyncStorage from '@react-native-async-storage/async-storage';

import { runsApi } from '@/features/runs/api/runsApi';
import { createLocalRunRepository, type RunRepository } from '@/features/runs/history/runHistoryRepository';
import { createRunSync } from '@/features/runs/sync/runSync';

export type { RunRepository } from '@/features/runs/history/runHistoryRepository';

/** Histórico salvo no aparelho (AsyncStorage): cache da conta e fila de envio. */
export const runRepository: RunRepository = createLocalRunRepository(AsyncStorage);

/** Histórico com a API (`/runs`) quando logado; só local para visitante/offline. */
export const runSync = createRunSync({ repo: runRepository, api: runsApi });
