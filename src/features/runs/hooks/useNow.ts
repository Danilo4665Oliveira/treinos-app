import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

/**
 * Relógio de UI: enquanto `active`, atualiza `Date.now()` a cada `intervalMs`
 * e imediatamente ao voltar do background, chamando `onTick` junto.
 *
 * O intervalo serve APENAS para redesenhar a tela — os tempos exibidos são
 * sempre derivados de timestamps, então atrasos do setInterval não geram drift.
 */
export function useNow(active: boolean, intervalMs = 200, onTick?: (now: number) => void): number {
  const [now, setNow] = useState(() => Date.now());
  const onTickRef = useRef(onTick);
  useEffect(() => {
    onTickRef.current = onTick;
  });

  useEffect(() => {
    if (!active) return;
    const update = () => {
      const t = Date.now();
      setNow(t);
      onTickRef.current?.(t);
    };
    const id = setInterval(update, intervalMs);
    const sub = AppState.addEventListener('change', (status) => {
      if (status === 'active') update();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [active, intervalMs]);

  return now;
}
