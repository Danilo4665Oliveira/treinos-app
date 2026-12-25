import { StyleSheet, Text, View } from 'react-native';

import { Label } from '@/components/Typography';
import { colors, radius, spacing } from '@/theme';

export function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.tile}>
      <Label>{label}</Label>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  value: { color: colors.text, fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
