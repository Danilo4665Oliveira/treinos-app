import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Body } from '@/components/Typography';
import { colors, radius, spacing } from '@/theme';
import { bandLabel, type ZoneBand } from '../engine/zoneCoach';
import { HR_ZONES, zoneRanges, type HrSettings } from '../engine/zones';

interface ZoneBandPickerProps {
  band: ZoneBand | null;
  onChange: (band: ZoneBand) => void;
  settings: HrSettings | null;
}

/**
 * Escolhe a faixa de zonas-alvo (ex.: Z2–Z3). Tocar fora da faixa a estende;
 * tocar dentro recomeça a seleção naquela zona.
 */
export function ZoneBandPicker({ band, onChange, settings }: ZoneBandPickerProps) {
  const pick = (id: ZoneBand['min']) => {
    if (!band) return onChange({ min: id, max: id });
    if (id < band.min) return onChange({ min: id, max: band.max });
    if (id > band.max) return onChange({ min: band.min, max: id });
    return onChange({ min: id, max: id });
  };

  const ranges = settings ? zoneRanges(settings) : null;
  let bpm: string | null = null;
  if (band && ranges) {
    const lo = ranges[band.min - 1];
    const hi = ranges[band.max - 1];
    if (lo && hi) bpm = `${bandLabel(band)}: ${lo.minBpm}–${hi.maxBpm} bpm`;
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {HR_ZONES.map((z) => {
          const selected = band !== null && z.id >= band.min && z.id <= band.max;
          return (
            <Pressable
              key={z.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${z.label} ${z.name}`}
              onPress={() => pick(z.id)}
              style={({ pressed }) => [
                styles.chip,
                {
                  borderColor: selected ? z.color : colors.border,
                  backgroundColor: selected ? `${z.color}22` : colors.surface,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Text style={[styles.zLabel, { color: selected ? z.color : colors.text }]}>{z.label}</Text>
              <Text style={styles.zName} numberOfLines={1}>
                {z.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {bpm ? (
        <Body style={styles.bpm}>{bpm}</Body>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => router.push('/perfil')}>
          <Body style={styles.warn}>Informe idade e FC de repouso no Perfil para ver as faixas em bpm. ›</Body>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.xs },
  chip: {
    flexGrow: 1,
    flexBasis: 0,
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    gap: 2,
  },
  zLabel: { fontSize: 16, fontWeight: '900' },
  zName: { color: colors.textMuted, fontSize: 10, fontWeight: '600' },
  bpm: { color: colors.text, fontWeight: '700' },
  warn: { color: colors.textMuted },
});
