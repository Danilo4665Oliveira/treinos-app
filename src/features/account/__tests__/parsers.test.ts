import { ApiParseError } from '@/services/parse';

import { parseAuthResponse, parseAuthUser, parseSessionResponse, parseUserTrainData, readCachedUser } from '../parsers';

// Respostas reais da bootcamp-treinos-api (better-auth 1.4).
const USER = {
  name: 'Ana Teste',
  email: 'ana@example.com',
  emailVerified: false,
  image: null,
  createdAt: '2026-12-25T20:40:02.561Z',
  updatedAt: '2026-12-25T20:40:02.561Z',
  id: 'wV1UedTfzKQLw8vDC08YLuwHnnzaMV7E',
};

const ANA = { id: USER.id, name: 'Ana Teste', email: 'ana@example.com', image: null };

describe('auth', () => {
  it('lê o usuário do sign-in e do sign-up', () => {
    expect(parseAuthResponse({ redirect: false, token: 'tok', user: USER })).toEqual(ANA);
    expect(parseAuthResponse({ token: 'tok', user: USER })).toEqual(ANA);
  });

  it('lê a sessão de get-session e trata null como deslogado', () => {
    const session = { expiresAt: '2027-01-01T20:40:02.833Z', token: 'tok', userId: USER.id, id: 's1' };
    expect(parseSessionResponse({ session, user: USER })).toEqual({ user: ANA, expiresAt: session.expiresAt });
    expect(parseSessionResponse(null)).toBeNull();
  });

  it('recusa formatos inesperados', () => {
    expect(() => parseAuthResponse({ token: 'tok' })).toThrow(ApiParseError);
    expect(() => parseAuthUser({ ...USER, email: 3 })).toThrow('user.email');
    expect(() => parseSessionResponse({ user: USER })).toThrow(ApiParseError);
  });

  it('usuário salvo corrompido é ignorado', () => {
    expect(readCachedUser(ANA)).toEqual(ANA);
    expect(readCachedUser({ id: 1 })).toBeNull();
    expect(readCachedUser(null)).toBeNull();
  });
});

describe('GET /me', () => {
  it('converte gramas em kg', () => {
    expect(
      parseUserTrainData({
        userId: 'u1',
        userName: 'Ana',
        weightInGrams: 62500,
        heightInCentimeters: 168,
        age: 29,
        bodyFatPercentage: 21,
      }),
    ).toEqual({ userName: 'Ana', weightKg: 62.5, heightCm: 168, age: 29, bodyFatPercentage: 21 });
  });

  it('null quando o cadastro físico não foi preenchido', () => {
    expect(parseUserTrainData(null)).toBeNull();
  });

  it('recusa campos com tipo errado', () => {
    expect(() => parseUserTrainData({ userName: 'Ana', weightInGrams: '62' })).toThrow('me.weightInGrams');
  });
});
