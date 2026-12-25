import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { Body, Subtitle, Title } from '@/components/Typography';
import { colors, radius, spacing, type IconName } from '@/theme';

interface ModeCardProps {
  title: string;
  description: string;
  icon: IconName;
  color: string;
  href: Href;
}

function ModeCard({ title, description, icon, color, href }: ModeCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => router.push(href)}
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.85 : 1 }]}
    >
      <View style={[styles.iconWrap, { backgroundColor: `${color}22` }]}>
        <MaterialCommunityIcons name={icon} size={34} color={color} />
      </View>
      <View style={styles.cardText}>
        <Subtitle>{title}</Subtitle>
        <Body>{description}</Body>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={28} color={colors.textMuted} />
    </Pressable>
  );
}

export default function RunsHomeScreen() {
  return (
    <Screen edges={['top', 'left', 'right']} scroll>
      <Title>Corridas</Title>
      <Body>Escolha o tipo de corrida e comece agora.</Body>
      <ModeCard
        title="Por ciclos"
        description="Treino intervalado guiado: alterne corrida e caminhada por N ciclos."
        icon="timer-sync-outline"
        color={colors.accent}
        href="/corridas/ciclos"
      />
      <ModeCard
        title="Por distância"
        description="Defina a distância alvo (1, 3, 5, 10 km ou personalizada) e cronometre."
        icon="map-marker-distance"
        color={colors.walk}
        href="/corridas/distancia"
      />
      <ModeCard
        title="Histórico"
        description="Suas corridas salvas neste aparelho: tempo, distância, ritmo e frequência cardíaca."
        icon="history"
        color={colors.textMuted}
        href="/corridas/historico"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  iconWrap: { width: 60, height: 60, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  cardText: { flex: 1, gap: spacing.xs },
});
