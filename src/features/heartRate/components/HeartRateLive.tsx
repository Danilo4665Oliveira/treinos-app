import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { HrConnectionStatus } from '@/contexts/HeartRateContext';
import { colors, radius, spacing } from '@/theme';
import type { HrSettings, HrZoneDef } from '../engine/zones';
import { connectionVisuals } from './connectionLabel';

interface HeartRateLiveProps {
  bpm: number | null;
  zone: HrZoneDef | null;
  status: HrConnectionStatus;
  settings: HrSettings | null;
}

/** BPM atual + zona (cor e rótulo) durante a corrida. Sem cinta, mostra um atalho discreto para conectar. */
export function HeartRateLive({ bpm, zone, status, settings }: HeartRateLiveProps) {
  if (status === 'unavailable' || status === 'idle') {
    return (
      <Pressable accessibilityRole="button" onPress={() => router.push('/cinta')} style={styles.empty}>
        <MaterialCommunityIcons name="heart-plus-outline" size={20} color={colors.textMuted} />
        <Text style={styles.emptyText}>Conectar cinta de frequência cardíaca (opcional)</Text>
      </Pressable>
    );
  }

  const tint = zone?.color ?? colors.border;
  const conn = connectionVisuals[status];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/cinta')}
      style={[
        styles.card,
        {
          borderColor: tint,
          backgroundColor: zone ? `${zone.color}1F` : colors.surface,
        },
      ]}
      accessibilityLabel={
        bpm !== null ? `${bpm} batimentos por minuto${zone ? `, zona ${zone.label}` : ''}` : conn.label
      }
    >
      <View style={styles.bpmBox}>
        <MaterialCommunityIcons name="heart-pulse" size={28} color={zone?.color ?? colors.danger} />
        <Text style={styles.bpm} numberOfLines={1}>
          {bpm ?? '--'}
        </Text>
        <Text style={styles.unit}>bpm</Text>
      </View>
      <View style={styles.zoneBox}>
        {zone ? (
          <View style={[styles.zonePill, { backgroundColor: zone.color }]}>
            <Text style={styles.zoneLabel}>{zone.label}</Text>
            <Text style={styles.zoneName}>{zone.name}</Text>
          </View>
        ) : (
          <Text style={styles.muted}>
            {settings ? (bpm !== null ? 'Abaixo de Z1' : '') : 'Configure a FCmax no Perfil'}
          </Text>
        )}
        <Text style={[styles.conn, { color: conn.color }]}>{conn.label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 2,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  bpmBox: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  bpm: {
    color: colors.text,
    fontSize: 48,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  unit: { color: colors.textMuted, fontSize: 16, fontWeight: '700' },
  zoneBox: { alignItems: 'flex-end', gap: spacing.xs, flexShrink: 1 },
  zonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  zoneLabel: { color: colors.background, fontSize: 22, fontWeight: '900' },
  zoneName: { color: colors.background, fontSize: 14, fontWeight: '700' },
  muted: { color: colors.textMuted, fontSize: 13, textAlign: 'right' },
  conn: { fontSize: 12, fontWeight: '700' },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  emptyText: { color: colors.textMuted, fontSize: 13 },
});
