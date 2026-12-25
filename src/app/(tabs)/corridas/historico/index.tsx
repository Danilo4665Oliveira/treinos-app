import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Subtitle } from '@/components/Typography';
import { runDistanceKm, runPaceLabel, runTitle } from '@/features/runs/history/describeRun';
import type { StoredRun } from '@/features/runs/types';
import { runRepository } from '@/services/runs';
import { colors, radius, spacing } from '@/theme';
import { formatDateTime, formatDuration, formatKm } from '@/utils/format';

function RunRow({ run, onDelete }: { run: StoredRun; onDelete: (run: StoredRun) => void }) {
  const km = runDistanceKm(run);
  const pace = runPaceLabel(run);
  const facts = [
    formatDuration(run.totalElapsedMs),
    km !== null ? formatKm(Math.round(km * 100) / 100) : null,
    pace,
    run.heartRate ? `${run.heartRate.avgBpm} bpm` : null,
  ].filter(Boolean);
  const color = run.type === 'cycles' ? colors.accent : colors.walk;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${runTitle(run)}, ${formatDateTime(run.startedAt)}`}
      accessibilityHint="Toque para ver detalhes; toque longo para apagar"
      onPress={() => router.push({ pathname: '/corridas/historico/[id]', params: { id: run.id } })}
      onLongPress={() => onDelete(run)}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.85 : 1 }]}
    >
      <View style={[styles.icon, { backgroundColor: `${color}22` }]}>
        <MaterialCommunityIcons
          name={run.type === 'cycles' ? 'timer-sync-outline' : 'map-marker-distance'}
          size={26}
          color={color}
        />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.title}>{runTitle(run)}</Text>
        <Text style={styles.date}>
          {formatDateTime(run.startedAt)}
          {run.completed ? '' : ' · encerrada'}
        </Text>
        <Text style={styles.facts}>{facts.join(' · ')}</Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textMuted} />
    </Pressable>
  );
}

export default function RunHistoryScreen() {
  const [runs, setRuns] = useState<StoredRun[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      runRepository
        .list()
        .then((list) => alive && setRuns(list))
        .catch(() => alive && setRuns([]));
      return () => {
        alive = false;
      };
    }, []),
  );

  const confirmDelete = useCallback((run: StoredRun) => {
    Alert.alert('Apagar corrida?', `${runTitle(run)}\n${formatDateTime(run.startedAt)}`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: () => {
          runRepository
            .remove(run.id)
            .then(() => setRuns((prev) => prev?.filter((r) => r.id !== run.id) ?? null))
            .catch(() => Alert.alert('Não foi possível apagar a corrida.'));
        },
      },
    ]);
  }, []);

  if (runs === null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <FlatList
      data={runs}
      keyExtractor={(r) => r.id}
      renderItem={({ item }) => <RunRow run={item} onDelete={confirmDelete} />}
      contentContainerStyle={styles.list}
      style={styles.bg}
      ListEmptyComponent={
        <View style={styles.empty}>
          <MaterialCommunityIcons name="run" size={48} color={colors.textMuted} />
          <Subtitle>Nenhuma corrida ainda</Subtitle>
          <Body style={styles.emptyText}>
            As corridas concluídas ou encerradas aparecem aqui, salvas neste aparelho.
          </Body>
        </View>
      }
      ListFooterComponent={
        runs.length > 0 ? <Body style={styles.hint}>Toque longo numa corrida para apagá-la.</Body> : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  bg: { backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  list: { padding: spacing.md, gap: spacing.sm, flexGrow: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  icon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: 16, fontWeight: '800' },
  date: { color: colors.textMuted, fontSize: 13 },
  facts: { color: colors.text, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.lg },
  emptyText: { textAlign: 'center' },
  hint: { textAlign: 'center', marginTop: spacing.sm, fontSize: 13 },
});
