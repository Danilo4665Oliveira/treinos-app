// Registra a task de GPS em segundo plano antes de qualquer tela (exigência do expo-task-manager).
import '@/features/runs/gps/backgroundLocation';

import { DarkTheme, SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { HeartRateProvider } from '@/contexts/HeartRateContext';
import { HrProfileProvider } from '@/contexts/HrProfileContext';
import { runSync } from '@/services/runs';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
  },
};

function RootNavigator() {
  const { status, user } = useAuth();
  const userId = status === 'authenticated' ? (user?.id ?? null) : null;
  // Logado (ao abrir o app ou entrar): envia as corridas salvas só no aparelho.
  useEffect(() => {
    if (userId) runSync.syncPending(userId).catch(() => {});
  }, [userId]);
  if (status !== 'loading') SplashScreen.hide();
  const inApp = status === 'authenticated' || status === 'guest';

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      {/* Sem sessão e sem modo visitante, só o login fica acessível. */}
      <Stack.Protected guard={inApp}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="execucao/ciclos" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="execucao/distancia" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="cinta" options={{ presentation: 'modal', title: 'Cinta cardíaca' }} />
      </Stack.Protected>
      <Stack.Protected guard={!inApp}>
        <Stack.Screen name="login" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'guest'}>
        <Stack.Screen name="entrar" options={{ presentation: 'modal', title: 'Entrar' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider value={theme}>
      <AuthProvider>
        <HrProfileProvider>
          <HeartRateProvider>
            <StatusBar style="light" />
            <RootNavigator />
          </HeartRateProvider>
        </HrProfileProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
