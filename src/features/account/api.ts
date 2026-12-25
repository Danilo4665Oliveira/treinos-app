import { apiRequest } from '@/services/api';

import { parseUserTrainData } from './parsers';

/** `GET /me` — dados físicos do usuário logado (ou `null`). */
export async function getMe() {
  const { data } = await apiRequest('/me');
  return parseUserTrainData(data);
}
