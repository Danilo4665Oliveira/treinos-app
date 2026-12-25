/**
 * Linha do tempo de "contando / pausado" da corrida — módulo puro.
 *
 * As posições do GPS em segundo plano podem chegar em lote, depois de uma pausa
 * ou retomada; por isso cada ponto é avaliado pelo estado no instante em que foi
 * capturado, não no instante em que chegou.
 */
export interface CountingChange {
  at: number;
  counting: boolean;
}

/** Acrescenta a mudança se ela alterar o estado atual. */
export function recordCounting(log: readonly CountingChange[], counting: boolean, at: number): CountingChange[] {
  const last = log[log.length - 1];
  if ((last?.counting ?? false) === counting) return log as CountingChange[];
  return [...log, { at, counting }];
}

/** Estado no instante `at` (antes do primeiro registro: não contando). */
export function countingAt(log: readonly CountingChange[], at: number): boolean {
  for (let i = log.length - 1; i >= 0; i--) {
    if (log[i]!.at <= at) return log[i]!.counting;
  }
  return false;
}

/** Houve início/retomada em `(from, to]` — a âncora anterior a isso não vale para somar distância. */
export function resumedBetween(log: readonly CountingChange[], from: number, to: number): boolean {
  return log.some((c) => c.counting && c.at > from && c.at <= to);
}
