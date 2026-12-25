import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { spacing } from '@/theme';

interface RunControlsProps {
  status: 'idle' | 'running' | 'paused' | 'finished' | 'stopped';
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onSkip?: () => void;
  stopLabel?: string;
}

/** Controles da execução: Iniciar · Pausar/Retomar · Pular fase · Parar. */
export function RunControls({ status, onStart, onPause, onResume, onStop, onSkip, stopLabel = 'Parar' }: RunControlsProps) {
  if (status === 'idle') {
    return <AppButton title="Iniciar" icon="play" size="lg" onPress={onStart} />;
  }
  if (status !== 'running' && status !== 'paused') return null;

  return (
    <View style={styles.wrapper}>
      {status === 'running' ? (
        <AppButton title="Pausar" icon="pause" size="lg" onPress={onPause} />
      ) : (
        <AppButton title="Retomar" icon="play" size="lg" onPress={onResume} />
      )}
      <View style={styles.row}>
        {onSkip ? (
          <AppButton title="Pular fase" icon="skip-next" variant="secondary" onPress={onSkip} style={styles.flex} />
        ) : null}
        <AppButton title={stopLabel} icon="stop" variant="danger" onPress={onStop} style={styles.flex} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
