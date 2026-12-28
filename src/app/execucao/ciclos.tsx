import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Screen } from '@/components/Screen';
import { Body, Subtitle } from '@/components/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { HeartRateLive } from '@/features/heartRate/components/HeartRateLive';
import { HrSummaryCard } from '@/features/heartRate/components/HrSummaryCard';
import { ZoneTargetBanner } from '@/features/heartRate/components/ZoneTargetBanner';
import type { ZoneBand } from '@/features/heartRate/engine/zoneCoach';
import { useHeartRateRecorder } from '@/features/heartRate/hooks/useHeartRateRecorder';
import { useZoneCoach } from '@/features/heartRate/hooks/useZoneCoach';
import { PhaseHero } from '@/features/runs/components/PhaseHero';
import { RunControls } from '@/features/runs/components/RunControls';
import { RunSummaryCard } from '@/features/runs/components/RunSummaryCard';
import { StatTile } from '@/features/runs/components/StatTile';
import { remainingSecondsCeil } from '@/features/runs/engine/intervalTimer';
import { buildCyclePhases, totalPhasesDuration } from '@/features/runs/engine/phases';
import { useConfirmExit } from '@/features/runs/hooks/useConfirmExit';
import { COUNTDOWN_WARNING_SECONDS, useIntervalTimer } from '@/features/runs/hooks/useIntervalTimer';
import { useRunFeedback } from '@/features/runs/hooks/useRunFeedback';
import { parseCycleParams, parseVoiceParam, parseZoneBandParam } from '@/features/runs/params';
import type { CycleRunConfig, Phase } from '@/features/runs/types';
import { runRepository, runSync } from '@/services/runs';
import { colors, spacing } from '@/theme';
import { formatDuration } from '@/utils/format';

export default function CycleRunScreen() {
  const params = useLocalSearchParams();
  const parsed = useMemo(() => parseCycleParams(params), [params]);
  const band = useMemo(() => parseZoneBandParam(params), [params]);
  const voice = parseVoiceParam(params);

  if (!parsed) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']}>
        <Subtitle>Configuração inválida</Subtitle>
        <AppButton title="Voltar" onPress={() => router.back()} />
      </Screen>
    );
  }
  return <CycleRun config={parsed.config} sound={parsed.sound} band={band} voice={voice} />;
}

function cycleLabel(phase: Phase | null, totalCycles: number) {
  if (!phase) return '-';
  if (phase.kind === 'warmup') return 'Aquecimento';
  if (phase.kind === 'cooldown') return 'Desaquecimento';
  return `${phase.cycle} de ${totalCycles}`;
}

function completedCycles(phases: readonly Phase[], phaseIndex: number, finished: boolean) {
  if (finished) return phases.reduce((max, p) => Math.max(max, p.cycle ?? 0), 0);
  // Ciclos cujas fases já terminaram antes da fase atual.
  const current = phases[phaseIndex];
  const done = phases.slice(0, phaseIndex).reduce((max, p) => Math.max(max, p.cycle ?? 0), 0);
  return current?.cycle === done ? done - 1 : done;
}

function CycleRun({
  config,
  sound,
  band,
  voice,
}: {
  config: CycleRunConfig;
  sound: boolean;
  band: ZoneBand | null;
  voice: boolean;
}) {
  useKeepAwake();
  const phases = useMemo(() => buildCyclePhases(config), [config]);
  const plannedMs = useMemo(() => totalPhasesDuration(phases), [phases]);
  const feedback = useRunFeedback(sound);

  const timer = useIntervalTimer(phases, {
    onPhaseChange: feedback.phaseChange,
    onCountdown: feedback.countdownTick,
    onFinish: feedback.finished,
  });

  const isEnded = timer.status === 'finished' || timer.status === 'stopped';
  const isActive = timer.status === 'running' || timer.status === 'paused';
  const hr = useHeartRateRecorder(timer.status === 'running', timer.state.endedAt);
  const zoneId = hr.bpm !== null && hr.settings ? (hr.zone?.id ?? 0) : null;
  useZoneCoach({
    zoneId,
    band,
    enabled: voice && band !== null && hr.settings !== null && timer.status === 'running',
  });
  const { status: authStatus, user } = useAuth();
  const userId = authStatus === 'authenticated' ? (user?.id ?? null) : null;

  // Salva o resumo uma única vez ao terminar/parar.
  const saved = useRef(false);
  useEffect(() => {
    if (!isEnded || saved.current || timer.state.startedAt === null) return;
    saved.current = true;
    runRepository
      .save({
        type: 'cycles',
        startedAt: new Date(timer.state.startedAt).toISOString(),
        endedAt: new Date(timer.state.endedAt ?? Date.now()).toISOString(),
        totalElapsedMs: timer.totalElapsedMs,
        completed: timer.status === 'finished',
        cycleConfig: config,
        completedCycles: completedCycles(phases, timer.phaseIndex, timer.status === 'finished'),
        heartRate: hr.summary ?? undefined,
        pendingFor: userId ?? undefined,
      })
      .then(() => {
        // Salvo no aparelho; logado, envia para a conta em segundo plano (falhou → fica pendente e vai depois).
        if (userId) runSync.syncPending(userId).catch(() => {});
      })
      .catch(() => Alert.alert('Não foi possível salvar', 'A corrida não entrou no histórico deste aparelho.'));
  }, [isEnded, timer.state, timer.status, timer.totalElapsedMs, timer.phaseIndex, config, phases, hr.summary, userId]);

  const confirmStop = useCallback(() => {
    Alert.alert('Encerrar treino?', 'O progresso até aqui será registrado.', [
      { text: 'Continuar treino', style: 'cancel' },
      { text: 'Encerrar', style: 'destructive', onPress: timer.stop },
    ]);
  }, [timer.stop]);

  const requestExit = useCallback(() => {
    if (isActive) confirmStop();
    else router.back();
  }, [isActive, confirmStop]);
  useConfirmExit(isActive, requestExit);

  const warning =
    timer.status === 'running' && remainingSecondsCeil(timer.phaseRemainingMs) <= COUNTDOWN_WARNING_SECONDS;

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']} scroll>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={requestExit} hitSlop={12}>
          <MaterialCommunityIcons name="close" size={28} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Corrida por ciclos</Text>
        <View style={styles.topSpacer} />
      </View>

      {isEnded ? (
        <>
          <RunSummaryCard
            completed={timer.status === 'finished'}
            lines={[
              {
                label: 'Tempo total',
                value: formatDuration(timer.totalElapsedMs),
              },
              {
                label: 'Ciclos completos',
                value: `${completedCycles(phases, timer.phaseIndex, timer.status === 'finished')} de ${config.cycles}`,
              },
              { label: 'Planejado', value: formatDuration(plannedMs) },
            ]}
          />
          {hr.summary ? <HrSummaryCard summary={hr.summary} hasZones={hr.settings !== null} /> : null}
          <AppButton title="Concluir" icon="check" size="lg" onPress={() => router.back()} />
        </>
      ) : (
        <>
          {timer.phase ? (
            <PhaseHero
              phase={timer.phase}
              remainingMs={timer.phaseRemainingMs}
              progress={timer.phaseProgress}
              nextPhase={timer.nextPhase}
              warning={warning}
              paused={timer.status === 'paused'}
            />
          ) : null}

          <HeartRateLive bpm={hr.bpm} zone={hr.zone} status={hr.status} settings={hr.settings} />

          {band && voice ? <ZoneTargetBanner band={band} zoneId={zoneId} settings={hr.settings} /> : null}

          <View style={styles.stats}>
            <StatTile label="Ciclo" value={cycleLabel(timer.phase, config.cycles)} />
            <StatTile label="Tempo total" value={formatDuration(timer.totalElapsedMs)} />
          </View>

          {timer.status === 'idle' ? (
            <Body style={styles.hint}>
              {config.cycles} ciclos · duração prevista {formatDuration(plannedMs)}. Mantenha o app aberto: a tela não
              vai apagar.
            </Body>
          ) : null}

          <RunControls
            status={timer.status}
            onStart={timer.start}
            onPause={() => {
              feedback.tap();
              timer.pause();
            }}
            onResume={() => {
              feedback.tap();
              timer.resume();
            }}
            onSkip={timer.skipPhase}
            onStop={confirmStop}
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
  stats: { flexDirection: 'row', gap: spacing.sm },
  hint: { textAlign: 'center' },
});
