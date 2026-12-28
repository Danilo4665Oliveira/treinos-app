import * as Speech from 'expo-speech';
import { useEffect, useRef } from 'react';

import {
  coachStep,
  INITIAL_COACH_STATE,
  relationFor,
  type CoachState,
  type ZoneBand,
} from '../engine/zoneCoach';

const TICK_MS = 1_000;

interface UseZoneCoachParams {
  /** Zona de FC atual: 1–5, 0 = abaixo da Z1, null = sem leitura/sem perfil. */
  zoneId: number | null;
  /** Faixa-alvo escolhida; null = treinador desligado. Memoize no chamador. */
  band: ZoneBand | null;
  /** Liga a fala (voz ativada E treino em andamento E perfil de FC válido). */
  enabled: boolean;
}

/**
 * Treinador de zona por voz: fala "acelera / segura o ritmo / na zona" conforme
 * a FC sai ou entra na faixa-alvo. Lógica de decisão em `zoneCoach` (pura);
 * aqui só ficam a fala (expo-speech) e os timers.
 */
export function useZoneCoach({ zoneId, band, enabled }: UseZoneCoachParams): void {
  const state = useRef<CoachState>(INITIAL_COACH_STATE);

  // Zera o estado ao desligar ou trocar a faixa, e cala a boca.
  useEffect(() => {
    state.current = INITIAL_COACH_STATE;
    if (!enabled) Speech.stop();
  }, [enabled, band?.min, band?.max]);

  useEffect(() => {
    if (!enabled || !band) return;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const relation = relationFor(zoneId, band);
      const { state: next, utterance } = coachStep(state.current, relation, Date.now());
      state.current = next;
      if (utterance) {
        Speech.stop();
        Speech.speak(utterance, { language: 'pt-BR', rate: 1, pitch: 1 });
      }
    };

    tick(); // reage na hora à mudança de zona
    const id = setInterval(tick, TICK_MS); // janela de estabilidade + lembretes
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [enabled, band, zoneId]);

  // Garante silêncio ao sair da tela.
  useEffect(
    () => () => {
      void Speech.stop();
    },
    [],
  );
}
