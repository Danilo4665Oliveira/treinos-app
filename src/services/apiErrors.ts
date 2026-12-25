/** Mensagens amigáveis (pt-BR) para os códigos de erro da API (better-auth e rotas Fastify). */

const MESSAGES = {
  INVALID_EMAIL_OR_PASSWORD: 'E-mail ou senha incorretos.',
  USER_ALREADY_EXISTS: 'Já existe uma conta com este e-mail.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Já existe uma conta com este e-mail.',
  PASSWORD_TOO_SHORT: 'A senha precisa ter pelo menos 8 caracteres.',
  PASSWORD_TOO_LONG: 'A senha é longa demais.',
  INVALID_EMAIL: 'E-mail inválido.',
  UNAUTHORIZED: 'Sua sessão expirou. Entre novamente.',
  NOT_FOUND_ERROR: 'Não encontrado. Ele pode ter sido removido.',
  SESSION_ALREADY_STARTED_ERROR: 'Este treino já foi iniciado.',
  WORKOUT_PLAN_NOT_ACTIVE_ERROR: 'Este plano não está ativo. Só o plano ativo pode ser iniciado.',
  FST_ERR_VALIDATION: 'Dados inválidos enviados à API.',
  INTERNAL_SERVER_ERROR: 'O servidor encontrou um erro. Tente novamente em instantes.',
  NETWORK_ERROR: 'Não foi possível conectar ao servidor. Verifique sua conexão e o EXPO_PUBLIC_API_URL.',
  TIMEOUT: 'O servidor demorou para responder. Tente novamente.',
  NOT_CONFIGURED: 'Servidor não configurado: defina EXPO_PUBLIC_API_URL no .env.',
  INVALID_RESPONSE: 'A API respondeu num formato inesperado.',
} satisfies Record<string, string>;

const byCode: Record<string, string | undefined> = MESSAGES;

/** Extrai `code` e `message`/`error` do corpo de erro (`{ code, message }` no better-auth, `{ error, code }` nas rotas). */
export function readErrorBody(body: unknown): { code: string | null; message: string | null } {
  if (typeof body !== 'object' || body === null) return { code: null, message: null };
  const b = body as Record<string, unknown>;
  const code = typeof b.code === 'string' ? b.code : null;
  const message = typeof b.message === 'string' ? b.message : typeof b.error === 'string' ? b.error : null;
  return { code, message };
}

export function friendlyErrorMessage(code: string | null, status: number): string {
  const known = code ? byCode[code] : undefined;
  if (known) return known;
  if (status === 401) return MESSAGES.UNAUTHORIZED;
  if (status === 404) return MESSAGES.NOT_FOUND_ERROR;
  if (status >= 500) return MESSAGES.INTERNAL_SERVER_ERROR;
  return `Erro ${status} ao chamar a API.`;
}
