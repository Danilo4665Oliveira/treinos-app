import { router } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Body, Label, Subtitle, Title } from '@/components/Typography';
import { isApiConfigured } from '@/config/env';
import { useAuth } from '@/contexts/AuthContext';
import { getMe } from '@/features/account/api';
import { useHeartRate } from '@/contexts/HeartRateContext';
import { connectionVisuals } from '@/features/heartRate/components/connectionLabel';
import { HrProfileForm } from '@/features/heartRate/components/HrProfileForm';
import { useApiQuery } from '@/hooks/useApiQuery';
import { colors, spacing } from '@/theme';

export default function ProfileScreen() {
  const { status, user } = useAuth();
  const hr = useHeartRate();
  const hrDevice = hr.device ?? hr.savedDevice;

  return (
    <Screen edges={['top', 'left', 'right']} scroll>
      <Title>Perfil</Title>
      {status === 'authenticated' && user ? (
        <AccountCard name={user.name} email={user.email} />
      ) : (
        <Card>
          <Subtitle>Você está como visitante</Subtitle>
          <Body>
            {isApiConfigured
              ? 'Entre para ver seus planos de treino (as corridas funcionam sem login).'
              : 'Configure EXPO_PUBLIC_API_URL no .env para habilitar o login.'}
          </Body>
          <AppButton title="Entrar ou criar conta" icon="login" onPress={() => router.push('/entrar')} />
        </Card>
      )}

      <Card>
        <Subtitle>Cinta cardíaca</Subtitle>
        <Body>
          {hrDevice ? `${hrDevice.name} · ` : ''}
          {connectionVisuals[hr.status].label}
          {hr.status === 'connected' && hr.bpm !== null ? ` · ${hr.bpm} bpm` : ''}
        </Body>
        <AppButton
          title={hrDevice ? 'Gerenciar cinta' : 'Conectar cinta'}
          icon="heart-pulse"
          variant="secondary"
          onPress={() => router.push('/cinta')}
        />
      </Card>

      <Card>
        <Subtitle>Zonas de frequência cardíaca</Subtitle>
        <HrProfileForm />
      </Card>
    </Screen>
  );
}

function AccountCard({ name, email }: { name: string; email: string }) {
  const { signOut } = useAuth();
  const fetcher = useCallback(() => getMe(), []);
  const me = useApiQuery(fetcher);

  const confirmSignOut = () =>
    Alert.alert('Sair da conta?', 'As corridas salvas no aparelho continuam aqui.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: () => signOut() },
    ]);

  return (
    <Card>
      <Subtitle>{name}</Subtitle>
      <Body>{email}</Body>
      <Label>Dados físicos</Label>
      {me.loading ? (
        <ActivityIndicator color={colors.accent} style={styles.start} />
      ) : me.error ? (
        <Body>Não foi possível carregar: {me.error.message}</Body>
      ) : me.data ? (
        <View style={styles.stats}>
          <Stat label="Peso" value={`${me.data.weightKg.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg`} />
          <Stat label="Altura" value={`${me.data.heightCm} cm`} />
          <Stat label="Idade" value={`${me.data.age} anos`} />
          <Stat label="Gordura" value={`${me.data.bodyFatPercentage}%`} />
        </View>
      ) : (
        <Body>Ainda não cadastrados na sua conta.</Body>
      )}
      <AppButton title="Sair" variant="secondary" icon="logout" onPress={confirmSignOut} />
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Body>{label}</Body>
      <Subtitle>{value}</Subtitle>
    </View>
  );
}

const styles = StyleSheet.create({
  start: { alignSelf: 'flex-start' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: { minWidth: '40%', gap: 2 },
});
