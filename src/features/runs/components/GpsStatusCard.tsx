import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Body } from '@/components/Typography';
import { colors, spacing, type IconName } from '@/theme';
import type { GpsTracker } from '../hooks/useGpsTracker';

/** Estado do GPS na corrida por distância, com a ação que destrava cada caso. */
export function GpsStatusCard({ gps }: { gps: GpsTracker }) {
  const row = (icon: IconName, color: string, text: string) => (
    <View style={styles.row}>
      <MaterialCommunityIcons name={icon} size={20} color={color} />
      <Text style={[styles.text, { color }]}>{text}</Text>
    </View>
  );

  switch (gps.status) {
    case 'checking':
      return null;
    case 'ready':
      return row('crosshairs-gps', colors.accent, 'GPS ativo');
    case 'searching':
      return row('crosshairs', colors.warmup, 'Procurando sinal de GPS… (ao ar livre fica mais rápido)');
    case 'prompt':
    case 'requesting':
      return (
        <Card>
          {row('map-marker-radius', colors.text, 'Medir distância e ritmo reais')}
          <Body>
            Permita o acesso à localização enquanto usa o app para o GPS medir seu percurso e encerrar a corrida ao
            atingir a meta. Sem permissão, a corrida funciona só com o cronômetro.
          </Body>
          <AppButton
            title="Permitir localização"
            icon="crosshairs-gps"
            disabled={gps.status === 'requesting'}
            onPress={gps.requestPermission}
          />
        </Card>
      );
    case 'denied':
      return (
        <Card>
          {row('crosshairs-off', colors.textMuted, 'Localização negada: usando só o cronômetro')}
          <AppButton title="Tentar de novo" variant="secondary" icon="refresh" onPress={gps.requestPermission} />
        </Card>
      );
    case 'blocked':
      return (
        <Card>
          {row('crosshairs-off', colors.textMuted, 'Localização bloqueada: usando só o cronômetro')}
          <Body>Para usar o GPS, permita a localização nos ajustes do aparelho.</Body>
          <AppButton title="Abrir ajustes" variant="secondary" icon="cog" onPress={gps.openSettings} />
        </Card>
      );
    case 'servicesOff':
      return (
        <Card>
          {row('crosshairs-off', colors.warmup, 'Localização do aparelho desligada')}
          <Body>Ative a localização nos ajustes rápidos. Enquanto isso, a corrida usa só o cronômetro.</Body>
          <AppButton title="Tentar de novo" variant="secondary" icon="refresh" onPress={gps.retry} />
        </Card>
      );
    case 'error':
      return (
        <Card>
          {row('alert-circle-outline', colors.danger, 'Falha no GPS: usando só o cronômetro')}
          <AppButton title="Tentar de novo" variant="secondary" icon="refresh" onPress={gps.retry} />
        </Card>
      );
    default:
      return null;
  }
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { flex: 1, fontSize: 15, fontWeight: '700' },
});
