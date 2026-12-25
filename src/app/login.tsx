import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Body, Label, Subtitle, Title } from '@/components/Typography';
import { env, isApiConfigured } from '@/config/env';
import { useAuth } from '@/contexts/AuthContext';
import { useApiHealth } from '@/hooks/useApiHealth';
import { colors, radius, spacing } from '@/theme';

type Mode = 'login' | 'register';

const MIN_PASSWORD = 8;

export default function LoginScreen() {
  const { status, notice, signIn, signUp, continueAsGuest } = useAuth();
  const { health, check } = useApiHealth();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const isModal = status === 'guest';

  const canSubmit =
    isApiConfigured &&
    /\S+@\S+\.\S+/.test(email.trim()) &&
    password.length >= MIN_PASSWORD &&
    (mode === 'login' || name.trim().length > 1);

  // Ao entrar (ou escolher o modo visitante), o guard do layout tira esta tela da pilha e abre as abas.
  const submit = async () => {
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') await signIn(email.trim(), password);
      else await signUp(name.trim(), email.trim(), password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível concluir. Tente novamente.');
      setLoading(false);
    }
  };

  const guest = () => (isModal ? router.back() : continueAsGuest());

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen scroll edges={isModal ? ['left', 'right', 'bottom'] : ['top', 'left', 'right', 'bottom']}>
        {!isModal ? (
          <View style={styles.brand}>
            <MaterialCommunityIcons name="lightning-bolt" size={32} color={colors.accent} />
            <Title>FIT.AI</Title>
          </View>
        ) : null}
        <Title>{mode === 'login' ? 'Bem-vindo de volta' : 'Crie sua conta'}</Title>

        {notice ? <Body style={styles.warn}>{notice}</Body> : null}
        <ServerStatus health={health} onRetry={check} />

        {mode === 'register' ? <Field label="Nome" value={name} onChangeText={setName} autoComplete="name" /> : null}
        <Field label="E-mail" value={email} onChangeText={setEmail} autoComplete="email" keyboardType="email-address" />
        <Field label={`Senha (mín. ${MIN_PASSWORD} caracteres)`} value={password} onChangeText={setPassword} secure />

        {error ? <Body style={styles.error}>{error}</Body> : null}

        <AppButton
          title={mode === 'login' ? 'Entrar' : 'Criar conta'}
          onPress={submit}
          loading={loading}
          disabled={!canSubmit}
        />
        <AppButton
          variant="ghost"
          title={mode === 'login' ? 'Não tem conta? Cadastre-se' : 'Já tem conta? Entrar'}
          onPress={() => {
            setError(null);
            setMode(mode === 'login' ? 'register' : 'login');
          }}
        />
        <AppButton
          variant="secondary"
          icon="run-fast"
          title={isModal ? 'Continuar sem conta' : 'Continuar como visitante'}
          onPress={guest}
        />
        <Body style={styles.hint}>
          No modo visitante as corridas, a cinta cardíaca e o histórico funcionam normalmente (ficam no aparelho). Os
          planos de treino exigem login.
        </Body>
      </Screen>
    </KeyboardAvoidingView>
  );
}

function ServerStatus({ health, onRetry }: { health: ReturnType<typeof useApiHealth>['health']; onRetry: () => void }) {
  if (health === 'online' || health === 'checking') return null;
  return (
    <Card>
      <Subtitle>{health === 'unconfigured' ? 'Servidor não configurado' : 'Servidor indisponível'}</Subtitle>
      <Body>
        {health === 'unconfigured'
          ? 'Defina EXPO_PUBLIC_API_URL no .env (veja o .env.example) para entrar ou criar conta.'
          : `Não foi possível falar com ${env.apiUrl}. Confira se a API está rodando e se o aparelho está na mesma rede.`}
      </Body>
      {health === 'offline' ? (
        <AppButton title="Tentar de novo" icon="refresh" variant="secondary" onPress={onRetry} />
      ) : null}
    </Card>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  secure?: boolean;
  autoComplete?: 'email' | 'name';
  keyboardType?: 'email-address';
}

function Field({ label, value, onChangeText, secure, autoComplete, keyboardType }: FieldProps) {
  return (
    <View style={styles.field}>
      <Label>{label}</Label>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secure}
        autoCapitalize={autoComplete === 'name' ? 'words' : 'none'}
        autoCorrect={false}
        autoComplete={secure ? 'password' : autoComplete}
        keyboardType={keyboardType}
        style={styles.input}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg },
  field: { gap: spacing.xs },
  input: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
    paddingHorizontal: spacing.md,
  },
  error: { color: colors.danger },
  warn: { color: colors.warmup },
  hint: { fontSize: 13, textAlign: 'center' },
});
