import { useEffect, useMemo, useRef, useState } from 'react';

import { useHeartRate } from '@/contexts/HeartRateContext';
import { useHrProfile } from '@/contexts/HrProfileContext';
import { addHrSample, createHrStats, pauseHrStats, summarizeHrStats } from '../engine/hrStats';
import { zoneForBpm } from '../engine/zones';

/**
 * Grava as leituras da cinta durante uma corrida. `counting` = treino em andamento
 * (pausado/parado não conta). Funciona sem cinta: nesse caso o resumo é null.
 */
/** `endedAt`: fim da corrida; o trecho desde a última leitura até ele entra no resumo sem esperar outra leitura. */
export function useHeartRateRecorder(counting: boolean, endedAt: number | null = null) {
  const { bpm, status, subscribe } = useHeartRate();
  const { settings } = useHrProfile();
  const [stats, setStats] = useState(createHrStats);

  const latest = useRef({ counting, settings });
  useEffect(() => {
    latest.current = { counting, settings };
  });

  // Momento da última pausa, aplicado antes da próxima leitura para não creditar o tempo pausado.
  const pausedAt = useRef<number | null>(null);
  useEffect(() => {
    if (!counting) pausedAt.current = Date.now();
  }, [counting]);

  useEffect(
    () =>
      subscribe(({ bpm: value, at }) => {
        const { counting: isCounting, settings: s } = latest.current;
        const zone = s ? (zoneForBpm(value, s)?.id ?? 0) : null;
        const pauseAt = pausedAt.current;
        pausedAt.current = null;
        setStats((prev) =>
          addHrSample(pauseAt !== null ? pauseHrStats(prev, pauseAt) : prev, {
            bpm: value,
            at,
            counting: isCounting,
            zone,
          }),
        );
      }),
    [subscribe],
  );

  const zone = useMemo(() => (bpm !== null && settings ? zoneForBpm(bpm, settings) : null), [bpm, settings]);
  const summary = useMemo(
    () => summarizeHrStats(endedAt !== null ? pauseHrStats(stats, endedAt) : stats),
    [stats, endedAt],
  );

  return { bpm, zone, status, settings, summary };
}
