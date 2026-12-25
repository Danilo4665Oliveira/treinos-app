import type { HrConnectionStatus } from '@/contexts/HeartRateContext';
import { colors } from '@/theme';

export const connectionVisuals: Record<HrConnectionStatus, { label: string; color: string }> = {
  unavailable: { label: 'Requer development build', color: colors.textMuted },
  idle: { label: 'Nenhuma cinta', color: colors.textMuted },
  connecting: { label: 'Conectando…', color: colors.warmup },
  connected: { label: 'Conectado', color: colors.accent },
  reconnecting: { label: 'Reconectando…', color: colors.warmup },
  disconnected: { label: 'Desconectado', color: colors.danger },
};
