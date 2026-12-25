import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { colors, spacing, type IconName } from '@/theme';

import { AppButton } from './AppButton';
import { Body, Subtitle } from './Typography';

interface StateViewProps {
  kind: 'loading' | 'empty' | 'error';
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

const icons: Record<Exclude<StateViewProps['kind'], 'loading'>, IconName> = {
  empty: 'clipboard-text-outline',
  error: 'cloud-alert',
};

/** Estado de carregando / vazio / erro para listas e telas que dependem da API. */
export function StateView({ kind, title, message, actionLabel, onAction }: StateViewProps) {
  return (
    <View style={styles.container} accessibilityLiveRegion="polite">
      {kind === 'loading' ? (
        <ActivityIndicator size="large" color={colors.accent} />
      ) : (
        <MaterialCommunityIcons
          name={icons[kind]}
          size={48}
          color={kind === 'error' ? colors.danger : colors.textMuted}
        />
      )}
      {title ? <Subtitle style={styles.center}>{title}</Subtitle> : null}
      {message ? <Body style={styles.center}>{message}</Body> : null}
      {actionLabel && onAction ? <AppButton title={actionLabel} variant="secondary" onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  center: { textAlign: 'center' },
});
