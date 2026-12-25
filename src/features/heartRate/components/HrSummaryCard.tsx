import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Label, Subtitle } from '@/components/Typography';
import { colors, radius, spacing } from '@/theme';
import { formatDuration } from '@/utils/format';
import type { HrSummary } from '../engine/hrStats';
import { HR_ZONES } from '../engine/zones';

/** Resumo de FC: BPM médio/máximo e tempo em cada zona. */
export function HrSummaryCard({ summary, hasZones }: { summary: HrSummary; hasZones: boolean }) {
  const total = HR_ZONES.reduce((acc, z) => acc + summary.timeInZoneMs[z.id], 0);
  return (
    <Card>
      <Subtitle>Frequência cardíaca</Subtitle>
      <View style={styles.row}>
        <View style={styles.stat}>
          <Label>BPM médio</Label>
          <Text style={styles.value}>{summary.avgBpm}</Text>
        </View>
        <View style={styles.stat}>
          <Label>BPM máximo</Label>
          <Text style={styles.value}>{summary.maxBpm}</Text>
        </View>
      </View>
      {hasZones ? (
        <View style={styles.zones}>
          <Label>Tempo em cada zona</Label>
          {[...HR_ZONES].reverse().map((z) => {
            const ms = summary.timeInZoneMs[z.id];
            const pct = total > 0 ? ms / total : 0;
            return (
              <View key={z.id} style={styles.zoneRow} accessibilityLabel={`${z.label}: ${formatDuration(ms)}`}>
                <Text style={[styles.zoneLabel, { color: z.color }]}>{z.label}</Text>
                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${Math.round(pct * 100)}%`,
                        backgroundColor: z.color,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.zoneTime}>{formatDuration(ms)}</Text>
              </View>
            );
          })}
        </View>
      ) : (
        <Label>Configure a FCmax no Perfil para ver o tempo em cada zona.</Label>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, gap: spacing.xs },
  value: {
    color: colors.text,
    fontSize: 32,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  zones: { gap: spacing.sm },
  zoneRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  zoneLabel: { width: 28, fontWeight: '900' },
  track: {
    flex: 1,
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: radius.pill },
  zoneTime: {
    width: 64,
    textAlign: 'right',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
});
