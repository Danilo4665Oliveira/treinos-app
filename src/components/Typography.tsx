import type { ReactNode } from 'react';
import { StyleSheet, Text, type TextStyle } from 'react-native';

import { colors } from '@/theme';

type Props = { children: ReactNode; style?: TextStyle | TextStyle[] };

export const Title = ({ children, style }: Props) => <Text style={[styles.title, style]}>{children}</Text>;
export const Subtitle = ({ children, style }: Props) => <Text style={[styles.subtitle, style]}>{children}</Text>;
export const Body = ({ children, style }: Props) => <Text style={[styles.body, style]}>{children}</Text>;
export const Label = ({ children, style }: Props) => <Text style={[styles.label, style]}>{children}</Text>;

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 28, fontWeight: '800' },
  subtitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  body: { color: colors.textMuted, fontSize: 15, lineHeight: 21 },
  label: { color: colors.textMuted, fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
});
