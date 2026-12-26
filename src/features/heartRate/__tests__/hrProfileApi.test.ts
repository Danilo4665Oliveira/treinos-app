import { ApiParseError } from '@/services/parse';

import { isEmptyHrProfile, parseHrProfile, reconcileHrProfile } from '../api/hrProfileApi';
import { EMPTY_HR_PROFILE } from '../engine/zones';

jest.mock('@/services/api', () => ({ apiRequest: jest.fn() }));

const LOCAL = { age: 30, maxHr: null, restingHr: 55 };
const REMOTE = { age: 30, maxHr: 185, restingHr: 55 };

describe('perfil de FC na API', () => {
  it('lê o perfil (null = não informado)', () => {
    expect(parseHrProfile(REMOTE)).toEqual(REMOTE);
    expect(parseHrProfile({ age: null, maxHr: null, restingHr: null })).toEqual(EMPTY_HR_PROFILE);
    expect(() => parseHrProfile({ age: '30', maxHr: null, restingHr: null })).toThrow(ApiParseError);
    expect(() => parseHrProfile({ age: 30.5, maxHr: null, restingHr: null })).toThrow('perfil.age');
  });

  it('isEmptyHrProfile', () => {
    expect(isEmptyHrProfile(EMPTY_HR_PROFILE)).toBe(true);
    expect(isEmptyHrProfile(LOCAL)).toBe(false);
  });
});

describe('reconcileHrProfile', () => {
  it('alteração local pendente vence e é enviada', () => {
    expect(reconcileHrProfile(LOCAL, true, REMOTE)).toEqual({ profile: LOCAL, push: true });
  });

  it('sem pendência, usa o perfil da conta', () => {
    expect(reconcileHrProfile(LOCAL, false, REMOTE)).toEqual({ profile: REMOTE, push: false });
  });

  it('conta sem perfil recebe o do aparelho', () => {
    expect(reconcileHrProfile(LOCAL, false, EMPTY_HR_PROFILE)).toEqual({ profile: LOCAL, push: true });
  });

  it('nada salvo em lugar nenhum: nada a enviar', () => {
    expect(reconcileHrProfile(EMPTY_HR_PROFILE, true, EMPTY_HR_PROFILE)).toEqual({
      profile: EMPTY_HR_PROFILE,
      push: false,
    });
  });
});
