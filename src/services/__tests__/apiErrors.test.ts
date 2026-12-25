import { friendlyErrorMessage, readErrorBody } from '../apiErrors';

describe('readErrorBody', () => {
  it('lê o formato do better-auth ({ code, message })', () => {
    expect(readErrorBody({ code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' })).toEqual({
      code: 'INVALID_EMAIL_OR_PASSWORD',
      message: 'Invalid email or password',
    });
  });

  it('lê o formato das rotas ({ error, code })', () => {
    expect(readErrorBody({ error: 'Unauthorized', code: 'UNAUTHORIZED' })).toEqual({
      code: 'UNAUTHORIZED',
      message: 'Unauthorized',
    });
  });

  it('tolera corpo vazio ou texto', () => {
    expect(readErrorBody(null)).toEqual({ code: null, message: null });
    expect(readErrorBody('Bad Gateway')).toEqual({ code: null, message: null });
  });
});

describe('friendlyErrorMessage', () => {
  it('traduz códigos conhecidos', () => {
    expect(friendlyErrorMessage('INVALID_EMAIL_OR_PASSWORD', 401)).toBe('E-mail ou senha incorretos.');
    expect(friendlyErrorMessage('USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 422)).toMatch(/já existe/i);
    expect(friendlyErrorMessage('SESSION_ALREADY_STARTED_ERROR', 409)).toMatch(/já foi iniciado/);
    expect(friendlyErrorMessage('WORKOUT_PLAN_NOT_ACTIVE_ERROR', 422)).toMatch(/não está ativo/);
  });

  it('cai no status quando o código é desconhecido', () => {
    expect(friendlyErrorMessage(null, 401)).toMatch(/sessão expirou/);
    expect(friendlyErrorMessage('X', 404)).toMatch(/Não encontrado/);
    expect(friendlyErrorMessage(null, 503)).toMatch(/servidor encontrou um erro/);
    expect(friendlyErrorMessage(null, 418)).toBe('Erro 418 ao chamar a API.');
  });
});
