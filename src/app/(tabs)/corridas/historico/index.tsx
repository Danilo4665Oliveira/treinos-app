import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Body, Subtitle } from '@/components/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { runDistanceKm, runPaceLabel, runTitle } from '@/features/runs/history/describeRun';
import type { StoredRun } from '@/features/runs/types';
import { runSync } from '@/services/runs';
import { colors, radius, spacing } from '@/theme';
import { formatDateTime, formatDuration, formatKm } from '@/utils/format';

function RunRow({ run, pending, onDelete }: { run: StoredRun; pending: boolean; onDelete: (run: StoredRun) => void }) {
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
        {pending ? (
          <View style={styles.pending}>
            <MaterialCommunityIcons name="cloud-upload-outline" size={14} color={colors.warmup} />
            <Text style={styles.pendingText}>Só no aparelho · será enviada à conta</Text>
          </View>
        ) : null}
        <Text style={styles.facts}>{facts.join(' · ')}</Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textMuted} />
    </Pressable>
  );
}

export default function RunHistoryScreen() {
  const { status, user } = useAuth();
  const userId = status === 'authenticated' ? (user?.id ?? null) : null;
  const [runs, setRuns] = useState<StoredRun[] | null>(null);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const loadId = useRef(0);

  const load = useCallback(async () => {
    const id = ++loadId.current;
    try {
      const result = await runSync.list(userId);
      if (id !== loadId.current) return;
      setRuns(result.runs);
      setRemoteError(result.remoteError);
    } catch {
      if (id === loadId.current) setRuns((prev) => prev ?? []);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        loadId.current++;
      };
    }, [load]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const confirmDelete = useCallback(
    (run: StoredRun) => {
      Alert.alert('Apagar corrida?', `${runTitle(run)}\n${formatDateTime(run.startedAt)}`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar',
          style: 'destructive',
          onPress: () => {
            runSync
              .remove(run, userId)
              .then(() => setRuns((prev) => prev?.filter((r) => r.id !== run.id) ?? null))
              .catch((e: unknown) =>
                Alert.alert('Não foi possível apagar a corrida.', e instanceof Error ? e.message : undefined),
              );
          },
        },
      ]);
    },
    [userId],
  );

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
      renderItem={({ item }) => (
        <RunRow run={item} pending={userId !== null && !item.ownerId} onDelete={confirmDelete} />
      )}
      contentContainerStyle={styles.list}
      style={styles.bg}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
      ListHeaderComponent={
        remoteError ? (
          <View style={styles.banner}>
            <MaterialCommunityIcons name="cloud-off-outline" size={18} color={colors.warmup} />
            <Text style={styles.bannerText}>
              Não foi possível carregar da sua conta: {remoteError} Mostrando as corridas salvas neste aparelho.
            </Text>
          </View>
        ) : undefined
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <MaterialCommunityIcons name="run" size={48} color={colors.textMuted} />
          <Subtitle>Nenhuma corrida ainda</Subtitle>
          <Body style={styles.emptyText}>
            {userId
              ? 'As corridas concluídas ou encerradas aparecem aqui e ficam salvas na sua conta.'
              : 'As corridas concluídas ou encerradas aparecem aqui, salvas neste aparelho. Entre para guardá-las na sua conta.'}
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
  pending: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pendingText: { color: colors.warmup, fontSize: 12, fontWeight: '600' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  bannerText: { flex: 1, color: colors.textMuted, fontSize: 13 },
});
