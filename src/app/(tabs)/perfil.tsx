import { router } from 'expo-router';

import { AppButton } from '@/components/AppButton';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Body, Subtitle, Title } from '@/components/Typography';
import { isApiConfigured } from '@/config/env';
import { useAuth } from '@/contexts/AuthContext';

export default function ProfileScreen() {
  const { status, user, signOut } = useAuth();

  return (
    <Screen edges={['top', 'left', 'right']}>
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
    </Screen>
  );
}
