import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Label } from '@/components/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useHrProfile } from '@/contexts/HrProfileContext';
import { colors, radius, spacing } from '@/theme';
import { estimateMaxHr, HR_LIMITS, resolveHrSettings, zoneRanges, type HrProfile } from '../engine/zones';

function toText(n: number | null) {
  return n === null ? '' : String(n);
}

function parseField(text: string, { min, max }: { min: number; max: number }): number | null | 'invalid' {
  const t = text.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isInteger(n) && n >= min && n <= max ? n : 'invalid';
}

/** Idade, FCmax (opcional, prioritária) e FC de repouso (opcional) + faixas das zonas. */
export function HrProfileForm() {
  const { profile, settings, saveProfile } = useHrProfile();
  const { status } = useAuth();
  const [age, setAge] = useState(toText(profile.age));
  const [maxHr, setMaxHr] = useState(toText(profile.maxHr));
  const [restingHr, setRestingHr] = useState(toText(profile.restingHr));
  const [loadedFrom, setLoadedFrom] = useState(profile);
  const [message, setMessage] = useState<string | null>(null);

  // Atualiza os campos quando o perfil salvo termina de carregar.
  if (loadedFrom !== profile) {
    setLoadedFrom(profile);
    setAge(toText(profile.age));
    setMaxHr(toText(profile.maxHr));
    setRestingHr(toText(profile.restingHr));
  }

  const save = async () => {
    const parsed = {
      age: parseField(age, HR_LIMITS.age),
      maxHr: parseField(maxHr, HR_LIMITS.maxHr),
      restingHr: parseField(restingHr, HR_LIMITS.restingHr),
    };
    if (Object.values(parsed).includes('invalid')) {
      setMessage(
        `Valores aceitos: idade ${HR_LIMITS.age.min}–${HR_LIMITS.age.max}, FCmax ${HR_LIMITS.maxHr.min}–${HR_LIMITS.maxHr.max}, repouso ${HR_LIMITS.restingHr.min}–${HR_LIMITS.restingHr.max}.`,
      );
      return;
    }
    const next = parsed as HrProfile;
    const resolved = resolveHrSettings(next);
    if (!resolved) {
      setMessage('Informe a idade ou a FC máxima.');
      return;
    }
    if (next.restingHr !== null && resolved.restingHr === null) {
      setMessage(`A FC de repouso deve ser menor que a FC máxima (${resolved.maxHr} bpm).`);
      return;
    }
    try {
      const savedTo = await saveProfile(next);
      setMessage(
        savedTo === 'account'
          ? 'Perfil salvo na sua conta.'
          : status === 'authenticated'
            ? 'Salvo no aparelho. Sem conexão com a conta agora: o perfil será enviado depois.'
            : 'Perfil salvo neste aparelho.',
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Não foi possível salvar o perfil.');
    }
  };

  const ageNum = Number(age);
  const estimate =
    Number.isInteger(ageNum) && ageNum >= HR_LIMITS.age.min && ageNum <= HR_LIMITS.age.max
      ? estimateMaxHr(ageNum)
      : null;

  return (
    <View style={styles.wrap}>
      <View style={styles.fields}>
        <Field label="Idade" value={age} onChange={setAge} placeholder="anos" />
        <Field label="FC máxima" value={maxHr} onChange={setMaxHr} placeholder={estimate ? String(estimate) : 'bpm'} />
        <Field label="FC repouso" value={restingHr} onChange={setRestingHr} placeholder="opcional" />
      </View>
      <Label>
        Deixe a FC máxima vazia para estimar por 220 − idade. Com FC de repouso, as zonas usam a FC de reserva
        (Karvonen).{status === 'authenticated' ? ' O perfil fica salvo na sua conta.' : ''}
      </Label>
      <AppButton title="Salvar perfil" icon="content-save" onPress={save} />
      {message ? <Text style={styles.message}>{message}</Text> : null}

      {settings ? (
        <View style={styles.zones}>
          <Label>
            FCmax {settings.maxHr} bpm ({settings.source === 'manual' ? 'informada' : 'estimada'})
            {settings.restingHr !== null ? ` · repouso ${settings.restingHr} bpm` : ''}
          </Label>
          {zoneRanges(settings).map((z) => (
            <View key={z.id} style={styles.zoneRow}>
              <View style={[styles.dot, { backgroundColor: z.color }]} />
              <Text style={styles.zoneText}>
                {z.label} · {z.name}
              </Text>
              <Text style={styles.zoneRange}>
                {z.minBpm}–{z.maxBpm} bpm
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Field(props: { label: string; value: string; onChange: (t: string) => void; placeholder: string }) {
  return (
    <View style={styles.field}>
      <Label>{props.label}</Label>
      <TextInput
        value={props.value}
        onChangeText={(t) => props.onChange(t.replace(/\D/g, ''))}
        keyboardType="number-pad"
        maxLength={3}
        placeholder={props.placeholder}
        placeholderTextColor={colors.textMuted}
        style={styles.input}
        accessibilityLabel={props.label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  fields: { flexDirection: 'row', gap: spacing.sm },
  field: { flex: 1, gap: spacing.xs },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  message: { color: colors.textMuted },
  zones: { gap: spacing.xs, marginTop: spacing.sm },
  zoneRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 12, height: 12, borderRadius: 6 },
  zoneText: { flex: 1, color: colors.text, fontWeight: '600' },
  zoneRange: { color: colors.textMuted, fontVariant: ['tabular-nums'] },
});
