import { router } from 'expo-router';

import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Body, Subtitle, Title } from '@/components/Typography';
import { isApiConfigured } from '@/config/env';
import { useAuth } from '@/contexts/AuthContext';
import { useHeartRate } from '@/contexts/HeartRateContext';
import { connectionVisuals } from '@/features/heartRate/components/connectionLabel';
import { HrProfileForm } from '@/features/heartRate/components/HrProfileForm';

export default function ProfileScreen() {
  const { status, user, signOut } = useAuth();
  const hr = useHeartRate();
  const hrDevice = hr.device ?? hr.savedDevice;

  return (
    <Screen edges={['top', 'left', 'right']} scroll>
      <Title>Perfil</Title>
      <Card>
        {status === 'authenticated' && user ? (
          <>
            <Subtitle>{user.name}</Subtitle>
            <Body>{user.email}</Body>
            <AppButton title="Sair" variant="secondary" icon="logout" onPress={signOut} />
          </>
        ) : (
          <>
            <Subtitle>Você está como convidado</Subtitle>
            <Body>
              {isApiConfigured
                ? 'Entre para sincronizar seus treinos (as corridas funcionam sem login).'
                : 'Configure EXPO_PUBLIC_API_URL no .env para habilitar o login.'}
            </Body>
            <AppButton title="Entrar ou criar conta" icon="login" onPress={() => router.push('/login')} />
          </>
        )}
      </Card>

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
