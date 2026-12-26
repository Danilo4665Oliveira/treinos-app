import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Screen } from '@/components/Screen';
import { Body, Subtitle } from '@/components/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { HrSummaryCard } from '@/features/heartRate/components/HrSummaryCard';
import { HR_ZONES } from '@/features/heartRate/engine/zones';
import { RouteMap } from '@/features/runs/components/RouteMap';
import { RunSummaryCard } from '@/features/runs/components/RunSummaryCard';
import { expandRoute } from '@/features/runs/engine/route';
import { runDetailLines, runTitle } from '@/features/runs/history/describeRun';
import type { StoredRun } from '@/features/runs/types';
import { runSync } from '@/services/runs';
import { colors } from '@/theme';
import { formatDateTime } from '@/utils/format';

export default function RunDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status, user } = useAuth();
  const userId = status === 'authenticated' ? (user?.id ?? null) : null;
  const [run, setRun] = useState<StoredRun | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const route = useMemo(() => (run?.gps?.route ? expandRoute(run.gps.route) : []), [run]);
  const retry = useCallback(() => {
    setError(null);
    setRun(undefined);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let alive = true;
    runSync
      .get(String(id), userId)
      .then((r) => alive && setRun(r))
      .catch((e: unknown) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : 'Tente novamente.');
        setRun(null);
      });
    return () => {
      alive = false;
    };
  }, [id, userId, attempt]);

  if (run === undefined) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  if (run === null) {
    return (
      <Screen>
        <Subtitle>{error ? 'Não foi possível carregar a corrida' : 'Corrida não encontrada'}</Subtitle>
        {error ? <Body>{error}</Body> : null}
        {error ? <AppButton title="Tentar de novo" icon="refresh" variant="secondary" onPress={retry} /> : null}
        <AppButton title="Voltar" onPress={() => router.back()} />
      </Screen>
    );
  }

  const confirmDelete = () => {
    Alert.alert('Apagar corrida?', 'Esta ação não pode ser desfeita.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: () => {
          runSync
            .remove(run, userId)
            .then(() => router.back())
            .catch((e: unknown) =>
              Alert.alert('Não foi possível apagar a corrida.', e instanceof Error ? e.message : undefined),
            );
        },
      },
    ]);
  };

  const hasZones = run.heartRate ? HR_ZONES.some((z) => run.heartRate!.timeInZoneMs[z.id] > 0) : false;

  return (
    <Screen scroll>
      <Subtitle>{runTitle(run)}</Subtitle>
      <Body>{formatDateTime(run.startedAt)}</Body>
      <RunSummaryCard completed={run.completed} lines={runDetailLines(run)} />
      {route.length > 0 ? <RouteMap segments={route} height={260} /> : null}
      {run.heartRate ? <HrSummaryCard summary={run.heartRate} hasZones={hasZones} /> : null}
      <AppButton title="Apagar corrida" variant="danger" icon="trash-can-outline" onPress={confirmDelete} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
});
