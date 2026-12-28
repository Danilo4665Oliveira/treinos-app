import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, type IconName } from '@/theme';
import { bandLabel, relationFor, type ZoneBand, type ZoneRelation } from '../engine/zoneCoach';
import type { HrSettings } from '../engine/zones';

interface ZoneTargetBannerProps {
  band: ZoneBand;
  /** Zona atual: 1–5, 0 = abaixo da Z1, null = sem leitura. */
  zoneId: number | null;
  settings: HrSettings | null;
}

const STATUS: Record<ZoneRelation, { text: string; color: string; icon: IconName }> = {
  below: { text: 'Acelere', color: colors.warmup, icon: 'arrow-up-bold' },
  above: { text: 'Diminua o ritmo', color: colors.danger, icon: 'arrow-down-bold' },
  in: { text: 'Na zona', color: colors.accent, icon: 'check-bold' },
};

/** Aviso visual da faixa-alvo durante o treino (reforça o treinador por voz). */
export function ZoneTargetBanner({ band, zoneId, settings }: ZoneTargetBannerProps) {
  const relation = settings ? relationFor(zoneId, band) : null;
  const status = relation ? STATUS[relation] : null;
  const tint = status?.color ?? colors.textMuted;

  return (
    <View style={[styles.card, { borderColor: tint, backgroundColor: `${tint}1F` }]}>
      <View style={styles.side}>
        <MaterialCommunityIcons name="target" size={20} color={tint} />
        <Text style={styles.label}>Alvo {bandLabel(band)}</Text>
      </View>
      <View style={styles.side}>
        {status ? <MaterialCommunityIcons name={status.icon} size={20} color={tint} /> : null}
        <Text style={[styles.status, { color: tint }]}>
          {status ? status.text : settings ? 'Aguardando FC…' : 'Configure a FCmax no Perfil'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 2,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  side: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexShrink: 1 },
  label: { color: colors.text, fontSize: 15, fontWeight: '800' },
  status: { fontSize: 15, fontWeight: '800' },
});
