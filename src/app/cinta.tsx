import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Body, Label, Subtitle } from '@/components/Typography';
import { useHeartRate } from '@/contexts/HeartRateContext';
import { connectionVisuals } from '@/features/heartRate/components/connectionLabel';
import { colors, radius, spacing } from '@/theme';

/** Modal de pareamento: procura cintas com o serviço Heart Rate (0x180D) e conecta. */
export default function HeartRateDeviceScreen() {
  const hr = useHeartRate();
  const { stopScan } = hr;
  useEffect(() => stopScan, [stopScan]);

  if (hr.status === 'unavailable') {
    return (
      <Screen scroll>
        <Card>
          <Subtitle>Bluetooth indisponível neste app</Subtitle>
          <Body>
            A cinta cardíaca usa Bluetooth LE, que exige um development build instalado num celular físico. O Expo Go e
            os simuladores não têm esse módulo. Veja o README (seção “Cinta cardíaca”). As corridas continuam
            funcionando sem a cinta.
          </Body>
        </Card>
      </Screen>
    );
  }

  const conn = connectionVisuals[hr.status];
  const current = hr.device ?? hr.savedDevice;

  return (
    <Screen scroll>
      <Card>
        <Label>Cinta</Label>
        <Subtitle>{current?.name ?? 'Nenhuma cinta pareada'}</Subtitle>
        <View style={styles.statusRow}>
          <View style={[styles.dot, { backgroundColor: conn.color }]} />
          <Text style={[styles.statusText, { color: conn.color }]}>{conn.label}</Text>
          {hr.status === 'connected' ? (
            <Text style={styles.bpm}>
              <MaterialCommunityIcons name="heart-pulse" size={22} color={colors.danger} /> {hr.bpm ?? '--'} bpm
            </Text>
          ) : null}
        </View>
        {hr.status === 'connected' || hr.status === 'reconnecting' || hr.status === 'connecting' ? (
          <AppButton title="Desconectar" icon="bluetooth-off" variant="secondary" onPress={hr.disconnect} />
        ) : current ? (
          <AppButton title="Reconectar" icon="bluetooth-connect" onPress={() => hr.connect(current)} />
        ) : null}
        {hr.savedDevice ? (
          <AppButton title="Esquecer cinta" icon="trash-can-outline" variant="secondary" onPress={hr.forget} />
        ) : null}
      </Card>

      <Card>
        <Subtitle>Procurar cintas</Subtitle>
        <Body>
          Coloque a cinta no peito (umedeça os eletrodos) para ela ligar e mantenha o celular por perto. Funciona com
          qualquer cinta Bluetooth padrão (ex.: Magene H64/H303, Polar, Garmin HRM). Não pareie pelas configurações do
          sistema — conecte por aqui.
        </Body>
        {!hr.bluetoothOn ? <Text style={styles.warn}>O Bluetooth do celular está desligado.</Text> : null}
        {hr.error ? <Text style={styles.warn}>{hr.error}</Text> : null}
        <AppButton
          title={hr.scanning ? 'Parar busca' : 'Procurar'}
          icon={hr.scanning ? 'stop' : 'magnify'}
          onPress={hr.scanning ? hr.stopScan : hr.startScan}
        />
        {hr.scanning ? <ActivityIndicator color={colors.accent} /> : null}
        {hr.scanResults.map((d) => (
          <Pressable
            key={d.id}
            accessibilityRole="button"
            accessibilityLabel={`Conectar a ${d.name}`}
            onPress={() => hr.connect(d)}
            style={({ pressed }) => [styles.device, pressed && styles.pressed]}
          >
            <MaterialCommunityIcons name="heart-pulse" size={22} color={colors.accent} />
            <View style={styles.deviceInfo}>
              <Text style={styles.deviceName}>{d.name}</Text>
              <Text style={styles.deviceId}>{d.id}</Text>
            </View>
            {d.rssi !== null ? <Text style={styles.deviceId}>{d.rssi} dBm</Text> : null}
          </Pressable>
        ))}
        {!hr.scanning && hr.scanResults.length === 0 ? <Label>Nenhuma cinta encontrada ainda.</Label> : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  statusText: { fontWeight: '700', flex: 1 },
  bpm: { color: colors.text, fontSize: 22, fontWeight: '900' },
  warn: { color: colors.danger },
  device: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
  },
  pressed: { opacity: 0.7 },
  deviceInfo: { flex: 1 },
  deviceName: { color: colors.text, fontWeight: '700' },
  deviceId: { color: colors.textMuted, fontSize: 12 },
});
