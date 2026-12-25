import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';

import { colors, phaseVisuals, radius, spacing } from '@/theme';
import { formatDuration } from '@/utils/format';

import type { Phase } from '../types';
import { ProgressBar } from './ProgressBar';

interface PhaseHeroProps {
  phase: Phase;
  remainingMs: number;
  progress: number;
  nextPhase: Phase | null;
  /** Destaca os últimos 3 segundos. */
  warning: boolean;
  paused: boolean;
}

/** Bloco principal da execução: fase atual (cor + ícone + rótulo) e contagem regressiva grande. */
export function PhaseHero({ phase, remainingMs, progress, nextPhase, warning, paused }: PhaseHeroProps) {
  const visual = phaseVisuals[phase.kind];
  const next = nextPhase ? phaseVisuals[nextPhase.kind] : null;

  return (
    <View
      style={[styles.container, { borderColor: visual.color, backgroundColor: `${visual.color}1F` }]}
      accessibilityLabel={`Fase atual: ${visual.label}. Restam ${formatDuration(remainingMs, { roundUp: true })}`}
    >
      <View style={[styles.badge, { backgroundColor: visual.color }]}>
        <MaterialCommunityIcons name={visual.icon} size={28} color={colors.background} />
        <Text style={styles.badgeText}>{visual.label}</Text>
      </View>

      <Text
        style={[styles.countdown, { color: warning ? visual.color : colors.text }, paused && styles.paused]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {formatDuration(remainingMs, { roundUp: true })}
      </Text>
      {paused ? <Text style={styles.pausedLabel}>PAUSADO</Text> : null}

      <ProgressBar progress={progress} color={visual.color} height={10} />

      <Text style={styles.next}>
        {next && nextPhase ? (
          <>
            Próximo: <Text style={{ color: next.color, fontWeight: '800' }}>{next.label}</Text> ·{' '}
            {formatDuration(nextPhase.durationMs)}
          </>
        ) : (
          'Última fase!'
        )}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 2,
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  badgeText: { color: colors.background, fontSize: 22, fontWeight: '900', letterSpacing: 2 },
  countdown: { fontSize: 104, fontWeight: '900', fontVariant: ['tabular-nums'], lineHeight: 116 },
  paused: { opacity: 0.5 },
  pausedLabel: { color: colors.textMuted, fontWeight: '800', letterSpacing: 3, marginTop: -spacing.sm },
  next: { color: colors.textMuted, fontSize: 16 },
});
