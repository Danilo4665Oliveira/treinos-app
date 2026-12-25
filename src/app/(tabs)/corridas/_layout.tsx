import { Stack } from 'expo-router';

import { colors } from '@/theme';

export const unstable_settings = {
  anchor: 'index',
};

export default function RunsLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="distancia" options={{ title: 'Corrida por distância' }} />
      <Stack.Screen name="ciclos" options={{ title: 'Corrida por ciclos' }} />
      <Stack.Screen name="historico/index" options={{ title: 'Histórico' }} />
      <Stack.Screen name="historico/[id]" options={{ title: 'Detalhes da corrida' }} />
    </Stack>
  );
}
