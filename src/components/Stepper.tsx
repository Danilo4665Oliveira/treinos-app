import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  /** Texto exibido no lugar do número (ex.: "01:30"). */
  display?: string;
  accessibilityLabel: string;
}

export function Stepper({ value, onChange, min, max, step = 1, display, accessibilityLabel }: StepperProps) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  return (
    <View style={styles.row} accessibilityLabel={accessibilityLabel}>
      <StepButton icon="minus" disabled={value <= min} onPress={() => onChange(clamp(value - step))} label={`Diminuir ${accessibilityLabel}`} />
      <Text style={styles.value} accessibilityLiveRegion="polite">
        {display ?? value}
      </Text>
      <StepButton icon="plus" disabled={value >= max} onPress={() => onChange(clamp(value + step))} label={`Aumentar ${accessibilityLabel}`} />
    </View>
  );
}

function StepButton({ icon, onPress, disabled, label }: { icon: 'plus' | 'minus'; onPress: () => void; disabled: boolean; label: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      style={({ pressed }) => [styles.button, { opacity: disabled ? 0.35 : pressed ? 0.7 : 1 }]}
    >
      <MaterialCommunityIcons name={icon} size={22} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  button: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { color: colors.text, fontSize: 22, fontWeight: '800', minWidth: 64, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
