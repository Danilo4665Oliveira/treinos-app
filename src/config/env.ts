/**
 * Variáveis de ambiente públicas (prefixo EXPO_PUBLIC_ são embutidas no bundle).
 * Defina em `.env` (veja `.env.example`).
 */
export const env = {
  apiUrl: (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, ''),
};

export const isApiConfigured = env.apiUrl.length > 0;
