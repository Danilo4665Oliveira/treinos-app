import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Screen } from '@/components/Screen';
import { Body, Subtitle } from '@/components/Typography';
import { HrSummaryCard } from '@/features/heartRate/components/HrSummaryCard';
import { HR_ZONES } from '@/features/heartRate/engine/zones';
import { RouteMap } from '@/features/runs/components/RouteMap';
import { RunSummaryCard } from '@/features/runs/components/RunSummaryCard';
import { expandRoute } from '@/features/runs/engine/route';
import { runDetailLines, runTitle } from '@/features/runs/history/describeRun';
import type { StoredRun } from '@/features/runs/types';
import { runRepository } from '@/services/runs';
import { colors } from '@/theme';
import { formatDateTime } from '@/utils/format';

export default function RunDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [run, setRun] = useState<StoredRun | null | undefined>(undefined);
  const route = useMemo(() => (run?.gps?.route ? expandRoute(run.gps.route) : []), [run]);

  useEffect(() => {
    let alive = true;
    runRepository
      .get(String(id))
      .then((r) => alive && setRun(r))
      .catch(() => alive && setRun(null));
    return () => {
      alive = false;
    };
  }, [id]);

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
        <Subtitle>Corrida não encontrada</Subtitle>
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
          runRepository
            .remove(run.id)
            .then(() => router.back())
            .catch(() => Alert.alert('Não foi possível apagar a corrida.'));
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
