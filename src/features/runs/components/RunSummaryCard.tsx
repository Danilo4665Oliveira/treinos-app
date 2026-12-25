import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/Card';
import { Body, Subtitle } from '@/components/Typography';
import { colors, spacing } from '@/theme';

interface RunSummaryCardProps {
  completed: boolean;
  lines: { label: string; value: string }[];
}

export function RunSummaryCard({ completed, lines }: RunSummaryCardProps) {
  return (
    <Card>
      <View style={styles.header}>
        <MaterialCommunityIcons
          name={completed ? 'trophy' : 'flag-checkered'}
          size={28}
          color={completed ? colors.accent : colors.textMuted}
        />
        <Subtitle>{completed ? 'Treino concluído!' : 'Treino encerrado'}</Subtitle>
      </View>
      {lines.map((line) => (
        <View key={line.label} style={styles.line}>
          <Body>{line.label}</Body>
          <Body style={styles.value}>{line.value}</Body>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  value: { color: colors.text, fontWeight: '700' },
});
