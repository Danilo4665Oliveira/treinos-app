import { StyleSheet, Text } from 'react-native';

import { colors, radius, spacing } from '@/theme';

export function Badge({ label, tone = 'accent' }: { label: string; tone?: 'accent' | 'muted' | 'done' }) {
  const palette =
    tone === 'accent'
      ? { bg: colors.accent, fg: colors.accentText }
      : tone === 'done'
        ? { bg: colors.walk, fg: colors.accentText }
        : { bg: colors.surfaceAlt, fg: colors.textMuted };
  return <Text style={[styles.badge, { backgroundColor: palette.bg, color: palette.fg }]}>{label}</Text>;
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});
