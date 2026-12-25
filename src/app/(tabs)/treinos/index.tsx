import { router } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { StateView } from '@/components/StateView';
import { Body, Subtitle, Title } from '@/components/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { listWorkoutPlans } from '@/features/workouts/api';
import { Badge } from '@/features/workouts/components/Badge';
import { ListRow } from '@/features/workouts/components/ListRow';
import type { WorkoutPlanSummary } from '@/features/workouts/types';
import { weekDayLabels, weekDayOf } from '@/features/workouts/weekDays';
import { useApiQuery } from '@/hooks/useApiQuery';
import { colors, spacing } from '@/theme';

export default function WorkoutsScreen() {
  const { status } = useAuth();
  const authenticated = status === 'authenticated';
  const fetcher = useCallback(() => listWorkoutPlans(), []);
  const { data, error, loading, refreshing, refresh, reload } = useApiQuery(fetcher, authenticated);

  if (!authenticated) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <View style={styles.content}>
          <Title>Treinos</Title>
          <Card>
            <Subtitle>Entre para ver seus planos</Subtitle>
            <Body>Os planos de treino ficam na sua conta FIT.AI. As corridas continuam disponíveis sem login.</Body>
            <AppButton title="Entrar ou criar conta" icon="login" onPress={() => router.push('/entrar')} />
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  const today = weekDayOf(new Date());

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <FlatList
        data={data ?? []}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
        ListHeaderComponent={<Title>Treinos</Title>}
        ListEmptyComponent={
          loading ? (
            <StateView kind="loading" message="Carregando seus planos…" />
          ) : error ? (
            <StateView
              kind="error"
              title="Não foi possível carregar"
              message={error.message}
              actionLabel="Tentar de novo"
              onAction={reload}
            />
          ) : (
            <StateView
              kind="empty"
              title="Nenhum plano de treino"
              message="Quando um plano for criado para você na FIT.AI, ele aparece aqui. Puxe para atualizar."
            />
          )
        }
        renderItem={({ item }) => <PlanRow plan={item} today={today} />}
      />
    </SafeAreaView>
  );
}

function PlanRow({ plan, today }: { plan: WorkoutPlanSummary; today: ReturnType<typeof weekDayOf> }) {
  const trainingDays = plan.workoutDays.filter((d) => !d.isRest);
  const todayDay = plan.workoutDays.find((d) => d.weekDay === today);
  return (
    <ListRow
      accessibilityLabel={`Plano ${plan.name}`}
      onPress={() =>
        router.push({ pathname: '/treinos/[planId]', params: { planId: plan.id, ativo: plan.isActive ? '1' : '0' } })
      }
    >
      <Badge label={plan.isActive ? 'ATIVO' : 'INATIVO'} tone={plan.isActive ? 'accent' : 'muted'} />
      <Subtitle>{plan.name}</Subtitle>
      <Body>
        {trainingDays.length} {trainingDays.length === 1 ? 'dia de treino' : 'dias de treino'} por semana
      </Body>
      {plan.isActive && todayDay ? (
        <Body style={styles.today}>
          Hoje ({weekDayLabels[today]}): {todayDay.isRest ? 'descanso' : todayDay.name}
        </Body>
      ) : null}
    </ListRow>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.md, flexGrow: 1 },
  today: { color: colors.accent, fontWeight: '700' },
});
