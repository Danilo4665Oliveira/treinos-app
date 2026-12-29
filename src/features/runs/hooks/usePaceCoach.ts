import * as Speech from 'expo-speech';
import { useEffect, useRef } from 'react';

import { INITIAL_PACE_COACH_STATE, paceCoachStep, type PaceCoachState } from '../engine/paceCoach';

interface UsePaceCoachParams {
  /** Distância medida pelo GPS, em metros. */
  distanceM: number;
  /** Tempo decorrido da corrida, em ms. */
  elapsedMs: number;
  /** Liga a fala (voz ativada E GPS medindo E treino em andamento). */
  enabled: boolean;
}

/**
 * Aviso de voz do pace: a cada quilômetro inteiro medido pelo GPS, fala o
 * número do quilômetro e o ritmo daquele trecho. A decisão fica em `paceCoach`
 * (pura); aqui só a fala (expo-speech). Não interrompe a fala em andamento
 * (ex.: um aviso de zona) — enfileira, porque o anúncio de km é raro.
 */
export function usePaceCoach({ distanceM, elapsedMs, enabled }: UsePaceCoachParams): void {
  const state = useRef<PaceCoachState>(INITIAL_PACE_COACH_STATE);

  // Zera o estado ao desligar, e cala a boca.
  useEffect(() => {
    if (!enabled) {
      state.current = INITIAL_PACE_COACH_STATE;
      Speech.stop();
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const { state: next, utterance } = paceCoachStep(state.current, distanceM, elapsedMs);
    state.current = next;
    if (utterance) Speech.speak(utterance, { language: 'pt-BR', rate: 1, pitch: 1 });
  }, [enabled, distanceM, elapsedMs]);

  // Garante silêncio ao sair da tela.
  useEffect(
    () => () => {
      void Speech.stop();
    },
    [],
  );
}
