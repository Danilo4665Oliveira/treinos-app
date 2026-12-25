// Registra a task de GPS em segundo plano antes de qualquer tela (exigência do expo-task-manager).
import '@/features/runs/gps/backgroundLocation';

import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider } from '@/contexts/AuthContext';
import { HeartRateProvider } from '@/contexts/HeartRateContext';
import { HrProfileProvider } from '@/contexts/HrProfileContext';
import { colors } from '@/theme';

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

export default function RootLayout() {
  return (
    <ThemeProvider value={theme}>
      <AuthProvider>
        <HrProfileProvider>
          <HeartRateProvider>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: colors.background },
                headerTintColor: colors.text,
                contentStyle: { backgroundColor: colors.background },
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="execucao/ciclos" options={{ headerShown: false, gestureEnabled: false }} />
              <Stack.Screen name="execucao/distancia" options={{ headerShown: false, gestureEnabled: false }} />
              <Stack.Screen name="login" options={{ presentation: 'modal', title: 'Entrar' }} />
              <Stack.Screen name="cinta" options={{ presentation: 'modal', title: 'Cinta cardíaca' }} />
            </Stack>
          </HeartRateProvider>
        </HrProfileProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
