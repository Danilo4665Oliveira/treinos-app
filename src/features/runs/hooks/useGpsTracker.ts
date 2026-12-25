import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { addGpsPoint, createGpsTrack, MAX_ACCURACY_M, reanchorGpsTrack, type GpsTrack } from '../engine/gpsTrack';

export type GpsPermission = 'checking' | 'prompt' | 'requesting' | 'denied' | 'blocked' | 'granted';
export type GpsStatus = GpsPermission | 'servicesOff' | 'searching' | 'ready' | 'error';

interface Options {
  /** Corrida em andamento (pontos somam distância). */
  counting: boolean;
  /** Mantém o GPS ligado; ao desligar (fim da corrida) a assinatura é encerrada para poupar bateria. */
  active: boolean;
  targetM?: number;
  /** Chamado uma vez, no callback do GPS, quando a distância medida atinge `targetM`. */
  onTargetReached?: () => void;
}

/** Opções para corrida: alta precisão, mas sem atualizações a cada centímetro. */
const WATCH_OPTIONS: Location.LocationOptions = {
  accuracy: Location.Accuracy.Highest,
  timeInterval: 1_000,
  distanceInterval: 3,
};

/**
 * GPS em primeiro plano para a corrida por distância.
 * Sem permissão (ou sem serviço de localização) a corrida segue só com o cronômetro.
 */
export function useGpsTracker({ counting, active, targetM, onTargetReached }: Options) {
  const [permission, setPermission] = useState<GpsPermission>('checking');
  const [servicesOff, setServicesOff] = useState(false);
  const [hasFix, setHasFix] = useState(false);
  const [everFixed, setEverFixed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [track, setTrack] = useState<GpsTrack>(createGpsTrack);
  const [retryToken, setRetryToken] = useState(0);

  const trackRef = useRef(track);
  const countingRef = useRef(counting);
  const targetRef = useRef(targetM);
  const onTargetRef = useRef(onTargetReached);
  const reachedRef = useRef(false);
  const permissionRef = useRef(permission);
  /** Houve pausa (ou ainda não começou) desde a última âncora contada: a âncora pode estar velha. */
  const pausedRef = useRef(true);
  useEffect(() => {
    countingRef.current = counting;
    if (!counting) pausedRef.current = true;
    permissionRef.current = permission;
    targetRef.current = targetM;
    onTargetRef.current = onTargetReached;
  });

  const applyPermission = useCallback((res: Location.LocationPermissionResponse) => {
    if (res.granted) setPermission('granted');
    else setPermission(res.canAskAgain ? (res.status === 'undetermined' ? 'prompt' : 'denied') : 'blocked');
  }, []);

  useEffect(() => {
    let alive = true;
    Location.getForegroundPermissionsAsync()
      .then((res) => alive && applyPermission(res))
      .catch(() => alive && setPermission('prompt'));
    // Ao voltar dos ajustes do sistema, relê a permissão (pode ter sido liberada lá).
    const appState = AppState.addEventListener('change', (s) => {
      const p = permissionRef.current;
      if (s !== 'active' || (p !== 'prompt' && p !== 'denied' && p !== 'blocked')) return;
      Location.getForegroundPermissionsAsync()
        .then((res) => alive && permissionRef.current === p && applyPermission(res))
        .catch(() => {});
    });
    return () => {
      alive = false;
      appState.remove();
    };
  }, [applyPermission]);

  const requestPermission = useCallback(async () => {
    setPermission('requesting');
    try {
      applyPermission(await Location.requestForegroundPermissionsAsync());
    } catch {
      setPermission('denied');
    }
  }, [applyPermission]);

  const openSettings = useCallback(() => {
    Linking.openSettings().catch(() => {});
  }, []);

  const retry = useCallback(() => setRetryToken((t) => t + 1), []);

  useEffect(() => {
    if (!active || permission !== 'granted') return;
    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;

    (async () => {
      try {
        const enabled = await Location.hasServicesEnabledAsync();
        if (cancelled) return;
        setServicesOff(!enabled);
        if (!enabled) return;
        setError(null);
        const sub = await Location.watchPositionAsync(
          WATCH_OPTIONS,
          (loc) => {
            const { latitude, longitude, accuracy } = loc.coords;
            const usable = accuracy !== null && accuracy <= MAX_ACCURACY_M;
            setHasFix(usable);
            const counting = countingRef.current;
            if (usable && counting && pausedRef.current) {
              // Primeiro ponto após iniciar/retomar: a âncora anterior à pausa não vale.
              trackRef.current = reanchorGpsTrack(trackRef.current, null);
              pausedRef.current = false;
            }
            const next = addGpsPoint(
              trackRef.current,
              { latitude, longitude, accuracy, at: loc.timestamp },
              counting,
            );
            if (next === trackRef.current) return;
            setEverFixed(true);
            trackRef.current = next;
            setTrack(next);
            const target = targetRef.current;
            if (target !== undefined && !reachedRef.current && countingRef.current && next.distanceM >= target) {
              reachedRef.current = true;
              onTargetRef.current?.();
            }
          },
          (reason) => {
            if (!cancelled) setError(reason);
          },
        );
        if (cancelled) sub.remove();
        else subscription = sub;
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Falha ao iniciar o GPS.');
      }
    })();

    // Ao voltar dos ajustes do sistema, tenta de novo (serviço de localização reativado).
    const appState = AppState.addEventListener('change', (s) => {
      if (s === 'active' && subscription === null) setRetryToken((t) => t + 1);
    });

    return () => {
      cancelled = true;
      subscription?.remove();
      appState.remove();
    };
  }, [active, permission, retryToken]);

  let status: GpsStatus = permission;
  if (permission === 'granted') {
    if (servicesOff) status = 'servicesOff';
    else if (error) status = 'error';
    else status = hasFix ? 'ready' : 'searching';
  }

  return {
    status,
    track,
    /** O GPS chegou a obter posição nesta corrida (distância/ritmo medidos são válidos). */
    used: permission === 'granted' && everFixed,
    error,
    requestPermission,
    openSettings,
    retry,
  };
}

export type GpsTracker = ReturnType<typeof useGpsTracker>;
