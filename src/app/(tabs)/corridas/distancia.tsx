import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Body, Label } from '@/components/Typography';
import { useHrProfile } from '@/contexts/HrProfileContext';
import { ZoneBandPicker } from '@/features/heartRate/components/ZoneBandPicker';
import type { ZoneBand } from '@/features/heartRate/engine/zoneCoach';
import { OptionChip } from '@/features/runs/components/OptionChip';
import { ToggleRow } from '@/features/runs/components/ToggleRow';
import { zoneCoachToParams } from '@/features/runs/params';
import { colors, radius, spacing } from '@/theme';
import { formatKm, parseDistanceKm } from '@/utils/format';

const PRESETS = [1, 3, 5, 10] as const;

export default function DistanceSetupScreen() {
  const [preset, setPreset] = useState<number | 'custom'>(5);
  const [customText, setCustomText] = useState('');
  const [sound, setSound] = useState(true);
  const [voiceOn, setVoiceOn] = useState(false);
  const [band, setBand] = useState<ZoneBand>({ min: 2, max: 3 });
  const { settings } = useHrProfile();

  const customKm = parseDistanceKm(customText);
  const distanceKm = preset === 'custom' ? customKm : preset;
  const showCustomError = preset === 'custom' && customText.length > 0 && customKm === null;

  const start = () => {
    if (distanceKm === null) return;
    router.push({
      pathname: '/execucao/distancia',
      params: { km: String(distanceKm), som: sound ? '1' : '0', ...zoneCoachToParams(voiceOn ? band : null, voiceOn) },
    });
  };

  return (
    <Screen scroll>
      <Card>
        <Label>Distância alvo</Label>
        <View style={styles.chips}>
          {PRESETS.map((km) => (
            <OptionChip key={km} label={`${km} km`} selected={preset === km} onPress={() => setPreset(km)} />
          ))}
        </View>
        <OptionChip label="Personalizada" selected={preset === 'custom'} onPress={() => setPreset('custom')} />
        {preset === 'custom' ? (
          <View style={styles.customRow}>
            <TextInput
              value={customText}
              onChangeText={setCustomText}
              placeholder="Ex.: 7,5"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
              autoFocus
              style={[styles.input, showCustomError && styles.inputError]}
              accessibilityLabel="Distância personalizada em quilômetros"
              maxLength={6}
            />
            <Body>km</Body>
          </View>
        ) : null}
        {showCustomError ? <Body style={styles.error}>Informe uma distância válida (ex.: 7,5).</Body> : null}
      </Card>

      <Card>
        <ToggleRow label="Som ao atingir a meta" value={sound} onChange={setSound} />
      </Card>

      <Card>
        <ToggleRow label="Treinador por voz" value={voiceOn} onChange={setVoiceOn} />
        {voiceOn ? (
          <>
            <Label>Zona-alvo</Label>
            <ZoneBandPicker band={band} onChange={setBand} settings={settings} />
            <Body>
              Com o GPS, a voz anuncia seu ritmo a cada quilômetro. Com a cinta de frequência cardíaca, também avisa pra
              acelerar ou segurar o ritmo conforme a zona-alvo acima.
            </Body>
          </>
        ) : null}
      </Card>

      <Body>
        Com a localização permitida, o GPS mede a distância e o ritmo reais e encerra a corrida ao atingir a meta. Sem
        GPS, o app cronometra seu tempo e calcula o ritmo médio pela distância alvo.
      </Body>

      <AppButton
        title={distanceKm ? `Começar ${formatKm(distanceKm)}` : 'Começar'}
        icon="play"
        size="lg"
        disabled={distanceKm === null}
        onPress={start}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: {
    flex: 1,
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
    paddingHorizontal: spacing.md,
  },
  inputError: { borderColor: colors.danger },
  error: { color: colors.danger },
});
