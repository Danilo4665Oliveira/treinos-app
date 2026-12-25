import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect } from 'react';

const shortBeep = require('../../../../assets/sounds/beep-curto.wav');
const longBeep = require('../../../../assets/sounds/beep-longo.wav');

/**
 * Feedback sensorial do treino: haptics sempre; som apenas se `soundEnabled`.
 * Falhas de haptics/áudio nunca devem quebrar o temporizador.
 */
export function useRunFeedback(soundEnabled: boolean) {
  const countdownPlayer = useAudioPlayer(shortBeep);
  const transitionPlayer = useAudioPlayer(longBeep);

  useEffect(() => {
    if (!soundEnabled) return;
    // Toca mesmo no modo silencioso e mistura com a música do usuário.
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(() => {});
  }, [soundEnabled]);

  const play = useCallback(
    (player: ReturnType<typeof useAudioPlayer>) => {
      if (!soundEnabled) return;
      try {
        player.seekTo(0);
        player.play();
      } catch {
        // ignora falhas de áudio
      }
    },
    [soundEnabled],
  );

  /** Aviso dos últimos 3 segundos da fase. */
  const countdownTick = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    play(countdownPlayer);
  }, [play, countdownPlayer]);

  /** Troca de fase. */
  const phaseChange = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    play(transitionPlayer);
  }, [play, transitionPlayer]);

  /** Fim do treino. */
  const finished = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    play(transitionPlayer);
  }, [play, transitionPlayer]);

  /** Toque leve em botões. */
  const tap = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
  }, []);

  return { countdownTick, phaseChange, finished, tap };
}

export type RunFeedback = ReturnType<typeof useRunFeedback>;
