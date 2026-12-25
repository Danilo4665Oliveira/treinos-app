import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Body } from '@/components/Typography';
import { colors, spacing, type IconName } from '@/theme';
import type { GpsTracker } from '../hooks/useGpsTracker';

/** Estado do GPS na corrida por distância, com a ação que destrava cada caso. */
export function GpsStatusCard({ gps }: { gps: GpsTracker }) {
  const active = gps.status === 'ready' || gps.status === 'searching';
  return (
    <>
      <ForegroundStatus gps={gps} />
      {active ? <BackgroundStatus gps={gps} /> : null}
    </>
  );
}

const row = (icon: IconName, color: string, text: string) => (
  <View style={styles.row}>
    <MaterialCommunityIcons name={icon} size={20} color={color} />
    <Text style={[styles.text, { color }]}>{text}</Text>
  </View>
);

/** Rastreio com a tela apagada: pede a permissão de segundo plano; recusada, segue só com o app aberto. */
function BackgroundStatus({ gps }: { gps: GpsTracker }) {
  if (gps.backgroundRunning) {
    return row('cellphone-lock', colors.textMuted, 'Continua medindo com a tela apagada');
  }
  switch (gps.background) {
    case 'prompt':
    case 'requesting':
      return (
        <Card>
          {row('cellphone-lock', colors.text, 'Medir com a tela apagada')}
          <Body>
            {Platform.OS === 'ios'
              ? 'Escolha "Permitir Sempre" para o GPS continuar medindo com a tela bloqueada ou com o app em segundo plano.'
              : 'Escolha "Permitir o tempo todo" para o GPS continuar medindo com a tela apagada. Uma notificação fica visível enquanto a corrida estiver em andamento.'}{' '}
            Sem isso, mantenha o app aberto para medir.
          </Body>
          <AppButton
            title="Permitir em segundo plano"
            variant="secondary"
            icon="cellphone-lock"
            disabled={gps.background === 'requesting'}
            onPress={gps.requestBackgroundPermission}
          />
        </Card>
      );
    case 'denied':
      return (
        <Card>
          {row('cellphone-off', colors.textMuted, 'Só mede com o app aberto (sem permissão de segundo plano)')}
          <AppButton title="Abrir ajustes" variant="secondary" icon="cog" onPress={gps.openSettings} />
        </Card>
      );
    default:
      return null;
  }
}

function ForegroundStatus({ gps }: { gps: GpsTracker }) {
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
