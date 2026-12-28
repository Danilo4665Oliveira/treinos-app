import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Stepper } from '@/components/Stepper';
import { Body, Label, Subtitle } from '@/components/Typography';
import { useHrProfile } from '@/contexts/HrProfileContext';
import { ZoneBandPicker } from '@/features/heartRate/components/ZoneBandPicker';
import type { ZoneBand } from '@/features/heartRate/engine/zoneCoach';
import { DurationStepper } from '@/features/runs/components/DurationStepper';
import { ToggleRow } from '@/features/runs/components/ToggleRow';
import { buildCyclePhases, totalPhasesDuration } from '@/features/runs/engine/phases';
import { cycleConfigToParams, LIMITS, zoneCoachToParams } from '@/features/runs/params';
import type { CycleRunConfig } from '@/features/runs/types';
import { phaseVisuals, spacing } from '@/theme';
import { formatDuration } from '@/utils/format';

export default function CyclesSetupScreen() {
  const [cycles, setCycles] = useState(6);
  const [runSeconds, setRunSeconds] = useState(60);
  const [walkSeconds, setWalkSeconds] = useState(90);
  const [warmupOn, setWarmupOn] = useState(true);
  const [warmupSeconds, setWarmupSeconds] = useState(300);
  const [cooldownOn, setCooldownOn] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(180);
  const [sound, setSound] = useState(true);
  const [voiceOn, setVoiceOn] = useState(false);
  const [band, setBand] = useState<ZoneBand>({ min: 2, max: 3 });
  const { settings } = useHrProfile();

  const config: CycleRunConfig = {
    cycles,
    runSeconds,
    walkSeconds,
    warmupSeconds: warmupOn ? warmupSeconds : 0,
    cooldownSeconds: cooldownOn ? cooldownSeconds : 0,
  };
  const totalMs = totalPhasesDuration(buildCyclePhases(config));

  const start = () => {
    router.push({
      pathname: '/execucao/ciclos',
      params: { ...cycleConfigToParams(config, sound), ...zoneCoachToParams(voiceOn ? band : null, voiceOn) },
    });
  };

  return (
    <Screen scroll>
      <Card>
        <Label>Ciclos</Label>
        <View style={styles.centerRow}>
          <Stepper
            value={cycles}
            onChange={setCycles}
            min={LIMITS.cycles.min}
            max={LIMITS.cycles.max}
            accessibilityLabel="número de ciclos"
          />
        </View>
      </Card>

      <Card>
        <Label style={{ color: phaseVisuals.run.color }}>Correndo</Label>
        <DurationStepper value={runSeconds} onChange={setRunSeconds} min={LIMITS.runSeconds.min} label="corrida" />
      </Card>

      <Card>
        <Label style={{ color: phaseVisuals.walk.color }}>Caminhando</Label>
        <DurationStepper value={walkSeconds} onChange={setWalkSeconds} label="caminhada" />
      </Card>

      <Card>
        <ToggleRow label="Aquecimento" value={warmupOn} onChange={setWarmupOn} />
        {warmupOn ? (
          <DurationStepper value={warmupSeconds} onChange={setWarmupSeconds} min={5} label="aquecimento" />
        ) : null}
      </Card>

      <Card>
        <ToggleRow label="Desaquecimento" value={cooldownOn} onChange={setCooldownOn} />
        {cooldownOn ? (
          <DurationStepper value={cooldownSeconds} onChange={setCooldownSeconds} min={5} label="desaquecimento" />
        ) : null}
      </Card>

      <Card>
        <ToggleRow label="Sons nas transições" value={sound} onChange={setSound} />
        <Body>A vibração (haptics) fica sempre ativa.</Body>
      </Card>

      <Card>
        <ToggleRow label="Treinador por voz" value={voiceOn} onChange={setVoiceOn} />
        {voiceOn ? (
          <>
            <Label>Zona-alvo</Label>
            <ZoneBandPicker band={band} onChange={setBand} settings={settings} />
            <Body>Durante o treino, a voz avisa pra acelerar ou segurar o ritmo conforme sua frequência cardíaca.</Body>
          </>
        ) : null}
      </Card>

      <View style={styles.summary}>
        <Body>Duração total</Body>
        <Subtitle>{formatDuration(totalMs)}</Subtitle>
      </View>

      <AppButton title="Começar treino" icon="play" size="lg" onPress={start} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  centerRow: { alignItems: 'center' },
  summary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
  },
});
