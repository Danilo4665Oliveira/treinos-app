import { Screen } from './Screen';
import { Body, Title } from './Typography';

export function PlaceholderScreen({ title, description }: { title: string; description: string }) {
  return (
    <Screen edges={['top', 'left', 'right']}>
      <Title>{title}</Title>
      <Body>{description}</Body>
    </Screen>
  );
}
