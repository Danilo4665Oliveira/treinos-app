import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { StateView } from '@/components/StateView';
import { Body, Label, Subtitle } from '@/components/Typography';
import { completeWorkoutSession, getWorkoutDay, startWorkoutSession } from '@/features/workouts/api';
import { Badge } from '@/features/workouts/components/Badge';
import type { WorkoutDayDetail } from '@/features/workouts/types';
import {
  daySessionState,
  formatEstimatedDuration,
  formatIsoDate,
  formatRest,
  weekDayLabels,
} from '@/features/workouts/weekDays';
import { useApiQuery } from '@/hooks/useApiQuery';
import { ApiError } from '@/services/api';
import { colors, spacing } from '@/theme';

export default function WorkoutDayScreen() {
  const { planId, dayId, ativo } = useLocalSearchParams<{ planId: string; dayId: string; ativo?: string }>();
  const fetcher = useCallback(() => getWorkoutDay(planId, dayId), [planId, dayId]);
  const { data, error, loading, refreshing, refresh, reload } = useApiQuery(fetcher);

  return (
    <>
      <Stack.Screen options={{ title: data?.name ?? 'Treino do dia' }} />
      <FlatList
        data={data?.exercises ?? []}
        keyExtractor={(e) => e.id}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
        ListHeaderComponent={
          data ? <DayHeader day={data} planId={planId} planActive={ativo !== '0'} onChanged={refresh} /> : undefined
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
            <StateView kind="empty" title={data?.isRest ? 'Dia de descanso' : 'Nenhum exercício neste dia'} />
          )
        }
        renderItem={({ item, index }) => (
          <Card style={styles.exercise}>
            <View style={styles.index}>
              <Subtitle style={styles.indexText}>{index + 1}</Subtitle>
            </View>
            <View style={styles.flex}>
              <Subtitle>{item.name}</Subtitle>
              <Body>
                {item.sets} {item.sets === 1 ? 'série' : 'séries'} × {item.reps} reps · descanso{' '}
                {formatRest(item.restTimeInSeconds)}
              </Body>
            </View>
          </Card>
        )}
      />
    </>
  );
}

function DayHeader({
  day,
  planId,
  planActive,
  onChanged,
}: {
  day: WorkoutDayDetail;
  planId: string;
  planActive: boolean;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  // Conclusão já gravada nesta tela: vale até o refresh trazer a sessão concluída (evita um 2º PATCH sobrescrever a data).
  const [completed, setCompleted] = useState<{ sessionId: string; completedOn: string } | null>(null);
  const serverState = daySessionState(day.sessions);
  const state =
    completed && serverState.kind === 'inProgress' && serverState.sessionId === completed.sessionId
      ? ({ kind: 'completed', ...completed } as const)
      : serverState;

  const act = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      Alert.alert('Não foi possível concluir', e instanceof Error ? e.message : 'Tente novamente.');
      // 409: já existe sessão para o dia (ex.: iniciada em outro aparelho) — recarrega para mostrar o estado real.
      if (!(e instanceof ApiError && e.status === 409)) return;
    } finally {
      setBusy(false);
    }
    onChanged();
  };

  const start = () => act(() => startWorkoutSession(planId, day.id));
  const complete = (sessionId: string) =>
    Alert.alert('Concluir treino?', 'O treino será marcado como concluído.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Concluir',
        onPress: () =>
          act(async () => {
            const done = await completeWorkoutSession(planId, day.id, sessionId);
            // Mesmo formato do GET do dia (data UTC YYYY-MM-DD).
            setCompleted({ sessionId: done.id, completedOn: done.completedAt.slice(0, 10) });
          }),
      },
    ]);

  return (
    <View style={styles.header}>
      <Label>{weekDayLabels[day.weekDay]}</Label>
      {!day.isRest ? (
        <Body>
          {day.exercises.length} {day.exercises.length === 1 ? 'exercício' : 'exercícios'} · cerca de{' '}
          {formatEstimatedDuration(day.estimatedDurationInSeconds)}
        </Body>
      ) : null}
      {!day.isRest ? (
        <Card>
          {state.kind === 'completed' ? (
            <>
              <Badge label="CONCLUÍDO" tone="done" />
              <Body>Treino concluído em {formatIsoDate(state.completedOn)}.</Body>
            </>
          ) : state.kind === 'inProgress' ? (
            <>
              <Badge label="EM ANDAMENTO" />
              <Body>
                Iniciado{state.startedOn ? ` em ${formatIsoDate(state.startedOn)}` : ''}. Faça os exercícios abaixo e
                conclua ao terminar.
              </Body>
              <AppButton
                title="Concluir treino"
                icon="check-bold"
                onPress={() => complete(state.sessionId)}
                loading={busy}
              />
            </>
          ) : (
            <>
              <Body>
                {planActive
                  ? 'Pronto para treinar? Inicie a sessão para registrar o treino.'
                  : 'Este plano não está ativo; só o plano ativo pode ser iniciado.'}
              </Body>
              <AppButton title="Iniciar treino" icon="play" onPress={start} loading={busy} disabled={!planActive} />
            </>
          )}
        </Card>
      ) : null}
      {day.exercises.length > 0 ? <Label>Exercícios</Label> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md, flexGrow: 1 },
  header: { gap: spacing.md },
  exercise: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  index: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexText: { color: colors.accent },
  flex: { flex: 1, gap: spacing.xs },
});
