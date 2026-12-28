/**
 * Treinador de zona (módulo puro, sem React/áudio).
 *
 * Decide QUANDO e O QUÊ falar durante a corrida, comparando a zona de FC atual
 * com a faixa-alvo escolhida. A fala (expo-speech) e os timers ficam no hook
 * `useZoneCoach`; aqui só há lógica determinística e testável.
 */

import type { HrZoneId } from './zones';

/** Faixa de zonas-alvo (ex.: Z2 até Z3). `min`/`max` inclusivos. */
export interface ZoneBand {
  min: HrZoneId;
  max: HrZoneId;
}

/** Relação da zona atual com a faixa-alvo. */
export type ZoneRelation = 'below' | 'in' | 'above';

/**
 * Posição da FC atual em relação à faixa.
 * `zoneId`: 1–5 (Z1–Z5), 0 = abaixo da Z1, null = sem leitura/sem perfil → sem relação.
 */
export function relationFor(zoneId: number | null, band: ZoneBand): ZoneRelation | null {
  if (zoneId === null) return null;
  if (zoneId < band.min) return 'below';
  if (zoneId > band.max) return 'above';
  return 'in';
}

/** Frases faladas (pt-BR). Trocar aqui muda o que o treinador diz. */
export const COACH_PHRASES: Record<ZoneRelation, string> = {
  below: 'Acelera! Você está abaixo da zona.',
  above: 'Segura o ritmo. Você passou da zona.',
  in: 'Isso! Você está na zona certa.',
};

export interface CoachState {
  /** Última relação efetivamente falada. */
  announced: ZoneRelation | null;
  /** Relação observada ainda não confirmada (aguardando estabilizar). */
  pending: ZoneRelation | null;
  /** Momento (ms) em que `pending` começou. */
  pendingSince: number;
  /** Momento (ms) da última fala. */
  lastSpokenAt: number;
}

export const INITIAL_COACH_STATE: CoachState = {
  announced: null,
  pending: null,
  pendingSince: 0,
  lastSpokenAt: 0,
};

export interface CoachOptions {
  /** Tempo que uma nova relação precisa se manter antes de ser anunciada (anti-flapping na borda). */
  enterStableMs: number;
  /** Intervalo para relembrar quando continuar FORA da zona. */
  repeatMs: number;
}

export const DEFAULT_COACH_OPTIONS: CoachOptions = {
  enterStableMs: 4_000,
  repeatMs: 25_000,
};

export interface CoachStep {
  state: CoachState;
  /** Frase a falar neste tick, ou null para ficar quieto. */
  utterance: string | null;
}

/**
 * Avança a máquina de estados um tick. Deve ser chamada a cada leitura de FC e
 * periodicamente (para a janela de estabilidade e os lembretes).
 *
 * - `relation === null` (sem leitura): não fala e preserva o estado.
 * - Uma relação só é anunciada após se manter por `enterStableMs`.
 * - Fora da zona (below/above), relembra a cada `repeatMs`.
 */
export function coachStep(
  state: CoachState,
  relation: ZoneRelation | null,
  now: number,
  opts: CoachOptions = DEFAULT_COACH_OPTIONS,
): CoachStep {
  if (relation === null) return { state, utterance: null };

  let { announced, pending, pendingSince, lastSpokenAt } = state;

  if (relation !== pending) {
    pending = relation;
    pendingSince = now;
  }

  const stable = now - pendingSince >= opts.enterStableMs;
  let utterance: string | null = null;

  if (stable) {
    const changed = relation !== announced;
    const shouldRemind = relation !== 'in' && now - lastSpokenAt >= opts.repeatMs;
    if (changed || shouldRemind) {
      utterance = COACH_PHRASES[relation];
      announced = relation;
      lastSpokenAt = now;
    }
  }

  return { state: { announced, pending, pendingSince, lastSpokenAt }, utterance };
}

/** Rótulo curto da faixa, ex.: "Z2" ou "Z2–Z3". */
export function bandLabel(band: ZoneBand): string {
  return band.min === band.max ? `Z${band.min}` : `Z${band.min}–Z${band.max}`;
}
