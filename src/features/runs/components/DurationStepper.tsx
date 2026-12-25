import { StyleSheet, View } from 'react-native';

import { Stepper } from '@/components/Stepper';
import { Body } from '@/components/Typography';
import { spacing } from '@/theme';

interface DurationStepperProps {
  /** Valor em segundos. */
  value: number;
  onChange: (seconds: number) => void;
  min?: number;
  max?: number;
  label: string;
}

/** Ajuste de duração em minutos e segundos (passo de 5 s). */
export function DurationStepper({ value, onChange, min = 0, max = 3600, label }: DurationStepperProps) {
  const minutes = Math.floor(value / 60);
  const seconds = value % 60;
  const clamp = (n: number) => Math.min(max, Math.max(min, n));

  return (
    <View style={styles.row}>
      <View style={styles.unit}>
        <Stepper
          value={minutes}
          min={0}
          max={Math.floor(max / 60)}
          onChange={(m) => onChange(clamp(m * 60 + seconds))}
          display={`${minutes}`}
          accessibilityLabel={`minutos de ${label}`}
        />
        <Body>min</Body>
      </View>
      <View style={styles.unit}>
        <Stepper
          value={seconds}
          min={0}
          max={55}
          step={5}
          onChange={(s) => onChange(clamp(minutes * 60 + s))}
          display={seconds.toString().padStart(2, '0')}
          accessibilityLabel={`segundos de ${label}`}
        />
        <Body>seg</Body>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.sm },
  unit: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
