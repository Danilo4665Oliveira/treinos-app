import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Screen } from '@/components/Screen';
import { Body, Label, Title } from '@/components/Typography';
import { isApiConfigured } from '@/config/env';
import { useAuth } from '@/contexts/AuthContext';
import { colors, radius, spacing } from '@/theme';

type Mode = 'login' | 'register';

export default function LoginScreen() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const canSubmit =
    isApiConfigured && email.includes('@') && password.length >= 8 && (mode === 'login' || name.trim().length > 1);

  const submit = async () => {
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') await signIn(email.trim(), password);
      else await signUp(name.trim(), email.trim(), password);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível concluir. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen scroll>
        <Title>{mode === 'login' ? 'Bem-vindo de volta' : 'Crie sua conta'}</Title>
        {!isApiConfigured ? (
          <Body style={styles.error}>EXPO_PUBLIC_API_URL não configurada. Veja o .env.example.</Body>
        ) : null}

        {mode === 'register' ? (
          <Field label="Nome" value={name} onChangeText={setName} autoComplete="name" />
        ) : null}
        <Field
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          autoComplete="email"
          keyboardType="email-address"
        />
        <Field label="Senha (mín. 8 caracteres)" value={password} onChangeText={setPassword} secure />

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
        <AppButton variant="secondary" title="Continuar sem conta" onPress={() => router.back()} />
      </Screen>
    </KeyboardAvoidingView>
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
});
