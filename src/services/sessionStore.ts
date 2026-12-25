import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { isCookieJar, type CookieJar } from './cookies';

const COOKIES_KEY = 'fitai.session-cookies';
const USER_KEY = 'fitai.session-user';

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') return globalThis.localStorage?.setItem(key, value);
  await SecureStore.setItemAsync(key, value);
}

async function removeItem(key: string): Promise<void> {
  if (Platform.OS === 'web') return globalThis.localStorage?.removeItem(key);
  await SecureStore.deleteItemAsync(key);
}

async function readJson(key: string): Promise<unknown> {
  const raw = await getItem(key).catch(() => null);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

let cachedJar: CookieJar | null = null;

/** Cookies da sessão e último usuário conhecido no SecureStore (Keychain/Keystore); localStorage no web. */
export const sessionStore = {
  async getCookies(): Promise<CookieJar> {
    if (cachedJar) return cachedJar;
    const v = await readJson(COOKIES_KEY);
    cachedJar = isCookieJar(v) ? v : {};
    return cachedJar;
  },
  async setCookies(jar: CookieJar): Promise<void> {
    cachedJar = jar;
    await setItem(COOKIES_KEY, JSON.stringify(jar));
  },
  async getUser(): Promise<unknown> {
    return readJson(USER_KEY);
  },
  async setUser(user: unknown): Promise<void> {
    await setItem(USER_KEY, JSON.stringify(user));
  },
  async clear(): Promise<void> {
    cachedJar = {};
    await Promise.all([removeItem(COOKIES_KEY), removeItem(USER_KEY)]);
  },
};
