import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Screen } from '@/components/Screen';
import { Label, Subtitle } from '@/components/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { HeartRateLive } from '@/features/heartRate/components/HeartRateLive';
import { HrSummaryCard } from '@/features/heartRate/components/HrSummaryCard';
import { ZoneTargetBanner } from '@/features/heartRate/components/ZoneTargetBanner';
import type { ZoneBand } from '@/features/heartRate/engine/zoneCoach';
import { useHeartRateRecorder } from '@/features/heartRate/hooks/useHeartRateRecorder';
import { useZoneCoach } from '@/features/heartRate/hooks/useZoneCoach';
import { averagePaceSecPerKm, currentPaceSecPerKm } from '@/features/runs/engine/gpsTrack';
import { GpsStatusCard } from '@/features/runs/components/GpsStatusCard';
import { RouteMap } from '@/features/runs/components/RouteMap';
import { compactRoute } from '@/features/runs/engine/route';
import { ProgressBar } from '@/features/runs/components/ProgressBar';
import { RunControls } from '@/features/runs/components/RunControls';
import { RunSummaryCard } from '@/features/runs/components/RunSummaryCard';
import { StatTile } from '@/features/runs/components/StatTile';
import { useConfirmExit } from '@/features/runs/hooks/useConfirmExit';
import { useGpsTracker } from '@/features/runs/hooks/useGpsTracker';
import { usePaceCoach } from '@/features/runs/hooks/usePaceCoach';
import { useRunFeedback } from '@/features/runs/hooks/useRunFeedback';
import { useStopwatch } from '@/features/runs/hooks/useStopwatch';
import { parseDistanceParam, parseSoundParam, parseVoiceParam, parseZoneBandParam } from '@/features/runs/params';
import { runRepository, runSync } from '@/services/runs';
import { colors, radius, spacing } from '@/theme';
import { formatDuration, formatKm, formatPace, formatPaceSeconds } from '@/utils/format';

export default function DistanceRunScreen() {
  const params = useLocalSearchParams();
  const distanceKm = parseDistanceParam(params);
  const sound = parseSoundParam(params);
  const band = useMemo(() => parseZoneBandParam(params), [params]);
  const voice = parseVoiceParam(params);

  if (distanceKm === null) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']}>
        <Subtitle>Distância inválida</Subtitle>
        <AppButton title="Voltar" onPress={() => router.back()} />
      </Screen>
    );
  }
  return <DistanceRun distanceKm={distanceKm} sound={sound} band={band} voice={voice} />;
}

function DistanceRun({
  distanceKm,
  sound,
  band,
  voice,
}: {
  distanceKm: number;
  sound: boolean;
  band: ZoneBand | null;
  voice: boolean;
}) {
  useKeepAwake();
  const stopwatch = useStopwatch();
  const feedback = useRunFeedback(sound);
  const [completed, setCompleted] = useState(false);

  const isActive = stopwatch.status === 'running' || stopwatch.status === 'paused';
  const isEnded = stopwatch.status === 'stopped';
  const hr = useHeartRateRecorder(stopwatch.status === 'running', stopwatch.state.endedAt);
  const zoneId = hr.bpm !== null && hr.settings ? (hr.zone?.id ?? 0) : null;
  useZoneCoach({
    zoneId,
    band,
    enabled: voice && band !== null && hr.settings !== null && stopwatch.status === 'running',
  });
  const { status: authStatus, user } = useAuth();
  const userId = authStatus === 'authenticated' ? (user?.id ?? null) : null;

  const { stop } = stopwatch;
  const onTargetReached = useCallback(
    (at: number) => {
      setCompleted(true);
      feedback.finished();
      stop(at);
    },
    [feedback, stop],
  );
  const gps = useGpsTracker({
    counting: stopwatch.status === 'running',
    active: !isEnded,
    targetM: distanceKm * 1000,
    onTargetReached,
  });
  const gpsDistanceKm = gps.track.distanceM / 1000;
  const avgPace = averagePaceSecPerKm(stopwatch.elapsedMs, gps.track.distanceM);
  usePaceCoach({
    distanceM: gps.track.distanceM,
    elapsedMs: stopwatch.elapsedMs,
    enabled: voice && gps.used && stopwatch.status === 'running',
  });

  const saved = useRef(false);
  useEffect(() => {
    const { startedAt, endedAt } = stopwatch.state;
    if (!isEnded || saved.current || startedAt === null) return;
    saved.current = true;
    runRepository
      .save({
        type: 'distance',
        startedAt: new Date(startedAt).toISOString(),
        endedAt: new Date(endedAt ?? Date.now()).toISOString(),
        totalElapsedMs: stopwatch.elapsedMs,
        completed,
        distanceKm,
        heartRate: hr.summary ?? undefined,
        pendingFor: userId ?? undefined,
        gps: gps.used
          ? {
              distanceKm: Math.round(gpsDistanceKm * 1000) / 1000,
              avgPaceSecPerKm: avgPace,
              route: compactRoute(gps.route),
            }
          : undefined,
      })
      .then(() => {
        // Salvo no aparelho; logado, envia para a conta em segundo plano (falhou → fica pendente e vai depois).
        if (userId) runSync.syncPending(userId).catch(() => {});
      })
      .catch(() => Alert.alert('Não foi possível salvar', 'A corrida não entrou no histórico deste aparelho.'));
  }, [
    isEnded,
    stopwatch.state,
    stopwatch.elapsedMs,
    completed,
    distanceKm,
    hr.summary,
    gps.used,
    gps.route,
    gpsDistanceKm,
    avgPace,
    userId,
  ]);

  const finish = useCallback(() => {
    if (gps.used && gps.status === 'ready') {
      const left = Math.max(0, distanceKm - gpsDistanceKm);
      Alert.alert('Encerrar corrida?', `Faltam ${formatKm(Math.round(left * 100) / 100)} para a meta.`, [
        { text: 'Continuar correndo', style: 'cancel' },
        {
          text: 'Encerrar',
          style: 'destructive',
          onPress: () => {
            setCompleted(false);
            stop();
          },
        },
      ]);
      return;
    }
    Alert.alert('Finalizar corrida', `Você completou ${formatKm(distanceKm)}?`, [
      { text: 'Continuar correndo', style: 'cancel' },
      {
        text: 'Não, encerrar',
        style: 'destructive',
        onPress: () => {
          setCompleted(false);
          stop();
        },
      },
      {
        text: 'Sim, concluí!',
        onPress: () => {
          setCompleted(true);
          feedback.finished();
          stop();
        },
      },
    ]);
  }, [distanceKm, stop, feedback, gps.used, gps.status, gpsDistanceKm]);

  const requestExit = useCallback(() => {
    if (isActive) finish();
    else router.back();
  }, [isActive, finish]);
  useConfirmExit(isActive, requestExit);

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} scroll>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={requestExit} hitSlop={12}>
          <MaterialCommunityIcons name="close" size={28} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Corrida por distância</Text>
        <View style={styles.topSpacer} />
      </View>

      {isEnded ? (
        <>
          <RunSummaryCard
            completed={completed}
            lines={
              gps.used
                ? [
                    { label: 'Distância alvo', value: formatKm(distanceKm) },
                    { label: 'Distância (GPS)', value: formatKm(Math.round(gpsDistanceKm * 100) / 100) },
                    { label: 'Tempo', value: formatDuration(stopwatch.elapsedMs) },
                    { label: 'Ritmo médio', value: formatPaceSeconds(avgPace) },
                  ]
                : [
                    { label: 'Distância alvo', value: formatKm(distanceKm) },
                    { label: 'Tempo', value: formatDuration(stopwatch.elapsedMs) },
                    ...(completed
                      ? [
                          {
                            label: 'Ritmo médio',
                            value: formatPace(stopwatch.elapsedMs, distanceKm),
                          },
                        ]
                      : []),
                  ]
            }
          />
          {gps.route.length > 0 ? <RouteMap segments={gps.route} /> : null}
          {hr.summary ? <HrSummaryCard summary={hr.summary} hasZones={hr.settings !== null} /> : null}
          <AppButton title="Concluir" icon="check" size="lg" onPress={() => router.back()} />
        </>
      ) : (
        <>
          <View style={styles.hero}>
            <View style={styles.badge}>
              <MaterialCommunityIcons name="flag-checkered" size={22} color={colors.background} />
              <Text style={styles.badgeText}>{formatKm(distanceKm)}</Text>
            </View>
            <Label>Tempo decorrido</Label>
            <Text
              style={[styles.time, stopwatch.status === 'paused' && styles.paused]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatDuration(stopwatch.elapsedMs)}
            </Text>
            {stopwatch.status === 'paused' ? <Text style={styles.pausedLabel}>PAUSADO</Text> : null}
          </View>

          <HeartRateLive bpm={hr.bpm} zone={hr.zone} status={hr.status} settings={hr.settings} />

          {band && voice ? <ZoneTargetBanner band={band} zoneId={zoneId} settings={hr.settings} /> : null}

          <GpsStatusCard gps={gps} />

          {gps.route.length > 0 ? <RouteMap segments={gps.route} live height={200} /> : null}

          {gps.used ? (
            <>
              <View style={styles.distance}>
                <View style={styles.distanceRow}>
                  <Label>Distância</Label>
                  <Text style={styles.distanceValue}>
                    {gpsDistanceKm.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    <Text style={styles.distanceTarget}> / {formatKm(distanceKm)}</Text>
                  </Text>
                </View>
                <ProgressBar progress={gpsDistanceKm / distanceKm} color={colors.walk} height={10} />
              </View>
              <View style={styles.stats}>
                <StatTile
                  label="Ritmo atual"
                  value={formatPaceSeconds(
                    stopwatch.status === 'running' ? currentPaceSecPerKm(gps.track, stopwatch.now) : null,
                  )}
                />
                <StatTile label="Ritmo médio" value={formatPaceSeconds(avgPace)} />
              </View>
            </>
          ) : (
            <View style={styles.stats}>
              <StatTile label="Ritmo se concluir agora" value={formatPace(stopwatch.elapsedMs, distanceKm)} />
            </View>
          )}

          <RunControls
            status={stopwatch.status}
            onStart={() => {
              feedback.phaseChange();
              stopwatch.start();
            }}
            onPause={() => {
              feedback.tap();
              stopwatch.pause();
            }}
            onResume={() => {
              feedback.tap();
              stopwatch.resume();
            }}
            onStop={finish}
            stopLabel="Finalizar"
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  topSpacer: { width: 28 },
  hero: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.walk,
    backgroundColor: `${colors.walk}1F`,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.walk,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  badgeText: { color: colors.background, fontSize: 20, fontWeight: '900' },
  time: {
    color: colors.text,
    fontSize: 96,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    lineHeight: 108,
  },
  paused: { opacity: 0.5 },
  pausedLabel: {
    color: colors.textMuted,
    fontWeight: '800',
    letterSpacing: 3,
    marginTop: -spacing.sm,
  },
  stats: { flexDirection: 'row', gap: spacing.md },
  distance: { gap: spacing.sm },
  distanceRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  distanceValue: { color: colors.text, fontSize: 40, fontWeight: '900', fontVariant: ['tabular-nums'] },
  distanceTarget: { color: colors.textMuted, fontSize: 18, fontWeight: '700' },
});
