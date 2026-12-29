/**
 * Aviso de voz do pace por quilômetro — módulo puro (sem React/Expo).
 *
 * A cada quilômetro inteiro cruzado (distância medida pelo GPS), gera uma frase
 * falada com o número do quilômetro e o ritmo daquele trecho (split): tempo e
 * distância desde o último anúncio. Se o GPS pular mais de 1 km de uma vez,
 * anuncia o quilômetro mais recente uma única vez. A fala (expo-speech) e os
 * timers ficam no hook `usePaceCoach`.
 */

export interface PaceCoachState {
  /** Maior quilômetro inteiro já anunciado (0 = nenhum ainda). */
  lastKm: number;
  /** Tempo decorrido (ms) no último anúncio. */
  lastElapsedMs: number;
  /** Distância medida (m) no último anúncio. */
  lastDistanceM: number;
}

export const INITIAL_PACE_COACH_STATE: PaceCoachState = { lastKm: 0, lastElapsedMs: 0, lastDistanceM: 0 };

export interface PaceCoachStep {
  state: PaceCoachState;
  utterance: string | null;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** Frase falada em pt-BR para o quilômetro `km` com ritmo `secPerKm` (null = sem ritmo válido). */
export function paceSplitPhrase(km: number, secPerKm: number | null): string {
  const kmPart = `Quilômetro ${km}.`;
  if (secPerKm === null || !Number.isFinite(secPerKm) || secPerKm <= 0) return kmPart;
  const total = Math.round(secPerKm);
  const min = Math.floor(total / 60);
  const sec = total % 60;
  const parts: string[] = [];
  if (min > 0) parts.push(`${min} ${plural(min, 'minuto', 'minutos')}`);
  if (sec > 0 || min === 0) parts.push(`${sec} ${plural(sec, 'segundo', 'segundos')}`);
  return `${kmPart} Ritmo ${parts.join(' e ')} por quilômetro.`;
}

/**
 * Decide se um novo quilômetro foi concluído. Recebe a distância medida e o
 * tempo decorrido atuais; devolve o estado atualizado e, quando há anúncio, a
 * frase. O ritmo do split é (tempo desde o último anúncio) / (distância desde
 * o último anúncio).
 */
export function paceCoachStep(state: PaceCoachState, distanceM: number, elapsedMs: number): PaceCoachStep {
  const km = Math.floor(distanceM / 1000);
  if (km <= state.lastKm) return { state, utterance: null };

  const splitMs = elapsedMs - state.lastElapsedMs;
  const splitM = distanceM - state.lastDistanceM;
  const secPerKm = splitM > 0 && splitMs > 0 ? splitMs / 1000 / (splitM / 1000) : null;

  return {
    state: { lastKm: km, lastElapsedMs: elapsedMs, lastDistanceM: distanceM },
    utterance: paceSplitPhrase(km, secPerKm),
  };
}
