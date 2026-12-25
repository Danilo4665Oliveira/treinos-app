import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Stepper } from '@/components/Stepper';
import { Body, Label, Subtitle } from '@/components/Typography';
import { DurationStepper } from '@/features/runs/components/DurationStepper';
import { buildCyclePhases, totalPhasesDuration } from '@/features/runs/engine/phases';
import { cycleConfigToParams, LIMITS } from '@/features/runs/params';
import type { CycleRunConfig } from '@/features/runs/types';
import { colors, phaseVisuals, spacing } from '@/theme';
import { formatDuration } from '@/utils/format';

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggleRow}>
      <Subtitle>{label}</Subtitle>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.accent, false: colors.surfaceAlt }}
        thumbColor={colors.text}
      />
    </View>
  );
}

export default function CyclesSetupScreen() {
  const [cycles, setCycles] = useState(6);
  const [runSeconds, setRunSeconds] = useState(60);
  const [walkSeconds, setWalkSeconds] = useState(90);
  const [warmupOn, setWarmupOn] = useState(true);
  const [warmupSeconds, setWarmupSeconds] = useState(300);
  const [cooldownOn, setCooldownOn] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(180);
  const [sound, setSound] = useState(true);

  const config: CycleRunConfig = {
    cycles,
    runSeconds,
    walkSeconds,
    warmupSeconds: warmupOn ? warmupSeconds : 0,
    cooldownSeconds: cooldownOn ? cooldownSeconds : 0,
  };
  const totalMs = totalPhasesDuration(buildCyclePhases(config));

  const start = () => {
    router.push({ pathname: '/execucao/ciclos', params: cycleConfigToParams(config, sound) });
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
        {warmupOn ? <DurationStepper value={warmupSeconds} onChange={setWarmupSeconds} min={5} label="aquecimento" /> : null}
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
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xs },
});
