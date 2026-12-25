import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import type { PhaseKind } from '@/features/runs/types';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const colors = {
  background: '#0B0B0F',
  surface: '#16161D',
  surfaceAlt: '#1F1F29',
  border: '#2A2A36',
  text: '#F5F5F7',
  textMuted: '#9A9AAB',
  accent: '#C6FF3D',
  accentText: '#0B0B0F',
  danger: '#FF5A5F',
  dangerText: '#FFFFFF',
  run: '#C6FF3D',
  walk: '#3DB8FF',
  warmup: '#FFB23D',
  cooldown: '#B07CFF',
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 22, pill: 999 } as const;

export interface PhaseVisual {
  label: string;
  color: string;
  icon: IconName;
}

export const phaseVisuals: Record<PhaseKind, PhaseVisual> = {
  warmup: { label: 'AQUECER', color: colors.warmup, icon: 'fire' },
  run: { label: 'CORRER', color: colors.run, icon: 'run-fast' },
  walk: { label: 'CAMINHAR', color: colors.walk, icon: 'walk' },
  cooldown: { label: 'DESAQUECER', color: colors.cooldown, icon: 'snowflake' },
};
