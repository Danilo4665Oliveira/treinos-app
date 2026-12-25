import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, RefreshControl, StyleSheet } from 'react-native';

import { StateView } from '@/components/StateView';
import { Body, Subtitle } from '@/components/Typography';
import { getWorkoutPlan } from '@/features/workouts/api';
import { Badge } from '@/features/workouts/components/Badge';
import { ListRow } from '@/features/workouts/components/ListRow';
import { formatEstimatedDuration, weekDayLabels, weekDayOf } from '@/features/workouts/weekDays';
import { useApiQuery } from '@/hooks/useApiQuery';
import { colors, spacing } from '@/theme';

export default function WorkoutPlanScreen() {
  const { planId, ativo } = useLocalSearchParams<{ planId: string; ativo?: string }>();
  const fetcher = useCallback(() => getWorkoutPlan(planId), [planId]);
  const { data, error, loading, refreshing, refresh, reload } = useApiQuery(fetcher);
  const today = weekDayOf(new Date());

  return (
    <>
      <Stack.Screen options={{ title: data?.name ?? 'Plano de treino' }} />
      <FlatList
        data={data?.workoutDays ?? []}
        keyExtractor={(d) => d.id}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
        ListHeaderComponent={
          ativo === '0' ? (
            <Body>Plano inativo: dá para consultar, mas só o plano ativo pode ser iniciado.</Body>
          ) : undefined
        }
        ListEmptyComponent={
          loading ? (
            <StateView kind="loading" />
          ) : error ? (
            <StateView
              kind="error"
              title="Não foi possível carregar"
              message={error.message}
              actionLabel="Tentar de novo"
              onAction={reload}
            />
          ) : (
            <StateView kind="empty" title="Plano sem dias de treino" />
          )
        }
        renderItem={({ item: day }) => (
          <ListRow
            accessibilityLabel={`${weekDayLabels[day.weekDay]}: ${day.isRest ? 'descanso' : day.name}`}
            onPress={
              day.isRest
                ? undefined
                : () =>
                    router.push({
                      pathname: '/treinos/[planId]/[dayId]',
                      params: { planId, dayId: day.id, ativo: ativo ?? '1' },
                    })
            }
          >
            {day.weekDay === today ? <Badge label="HOJE" /> : null}
            <Body style={styles.weekDay}>{weekDayLabels[day.weekDay]}</Body>
            <Subtitle>{day.isRest ? 'Descanso' : day.name}</Subtitle>
            {!day.isRest ? (
              <Body>
                {day.exercisesCount} {day.exercisesCount === 1 ? 'exercício' : 'exercícios'} ·{' '}
                {formatEstimatedDuration(day.estimatedDurationInSeconds)}
              </Body>
            ) : null}
          </ListRow>
        )}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md, flexGrow: 1 },
  weekDay: { color: colors.accent, fontWeight: '700' },
});
