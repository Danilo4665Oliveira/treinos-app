import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking } from 'react-native';

import { addGpsPoint, createGpsTrack, MAX_ACCURACY_M, reanchorGpsTrack, type GpsTrack } from '../engine/gpsTrack';
import { countingAt, recordCounting, resumedBetween, type CountingChange } from '../engine/countingTimeline';
import { createRoute, updateRoute, type Route } from '../engine/route';
import {
  startBackgroundLocation,
  stopBackgroundLocation,
  subscribeBackgroundLocation,
} from '../gps/backgroundLocation';

export type GpsPermission = 'checking' | 'prompt' | 'requesting' | 'denied' | 'blocked' | 'granted';
export type GpsStatus = GpsPermission | 'servicesOff' | 'searching' | 'ready' | 'error';
/** Permissão de segundo plano ("Sempre" no iOS); só é pedida depois da de primeiro plano. */
export type BackgroundPermission = 'unknown' | 'prompt' | 'requesting' | 'denied' | 'granted';

interface Options {
  /** Corrida em andamento (pontos somam distância). */
  counting: boolean;
  /** Mantém o GPS ligado; ao desligar (fim da corrida) o rastreio é encerrado para poupar bateria. */
  active: boolean;
  targetM?: number;
  /** Chamado uma vez quando a distância medida atinge `targetM`, com o instante da captura do ponto. */
  onTargetReached?: (at: number) => void;
}

const toBackgroundPermission = (res: Location.LocationPermissionResponse): BackgroundPermission =>
  res.granted ? 'granted' : res.status === 'undetermined' ? 'prompt' : 'denied';

/** Opções para corrida: alta precisão, mas sem atualizações a cada centímetro. */
const WATCH_OPTIONS: Location.LocationOptions = {
  accuracy: Location.Accuracy.Highest,
  timeInterval: 1_000,
  distanceInterval: 3,
};

/**
 * GPS da corrida por distância. Com permissão de segundo plano usa
 * `startLocationUpdatesAsync` (continua com a tela apagada; no Android com
 * notificação de serviço em primeiro plano); senão, `watchPositionAsync`
 * (só com o app aberto). Sem permissão a corrida segue só com o cronômetro.
 */
export function useGpsTracker({ counting, active, targetM, onTargetReached }: Options) {
  const [permission, setPermission] = useState<GpsPermission>('checking');
  const [background, setBackground] = useState<BackgroundPermission>('unknown');
  const [backgroundRunning, setBackgroundRunning] = useState(false);
  const [servicesOff, setServicesOff] = useState(false);
  const [hasFix, setHasFix] = useState(false);
  const [everFixed, setEverFixed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [track, setTrack] = useState<GpsTrack>(createGpsTrack);
  const [route, setRoute] = useState<Route>(createRoute);
  const [retryToken, setRetryToken] = useState(0);

  const trackRef = useRef(track);
  const routeRef = useRef(route);
  const countingLogRef = useRef<CountingChange[]>([]);
  const targetRef = useRef(targetM);
  const onTargetRef = useRef(onTargetReached);
  const reachedRef = useRef(false);
  const permissionRef = useRef(permission);
  const backgroundRef = useRef(background);
  useEffect(() => {
    countingLogRef.current = recordCounting(countingLogRef.current, counting, Date.now());
  }, [counting]);
  useEffect(() => {
    permissionRef.current = permission;
    backgroundRef.current = background;
    targetRef.current = targetM;
    onTargetRef.current = onTargetReached;
  });

  const applyPermission = useCallback((res: Location.LocationPermissionResponse) => {
    if (res.granted) setPermission('granted');
    else setPermission(res.canAskAgain ? (res.status === 'undetermined' ? 'prompt' : 'denied') : 'blocked');
  }, []);

  const refreshBackground = useCallback(
    () =>
      Location.getBackgroundPermissionsAsync().then(
        (res) => setBackground(toBackgroundPermission(res)),
        () => setBackground('denied'),
      ),
    [],
  );

  useEffect(() => {
    let alive = true;
    Location.getForegroundPermissionsAsync()
      .then((res) => alive && applyPermission(res))
      .catch(() => alive && setPermission('prompt'));
    // Ao voltar dos ajustes do sistema, relê as permissões (podem ter sido liberadas lá).
    const appState = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      const p = permissionRef.current;
      if (p === 'prompt' || p === 'denied' || p === 'blocked') {
        Location.getForegroundPermissionsAsync()
          .then((res) => alive && permissionRef.current === p && applyPermission(res))
          .catch(() => {});
      }
      if (p === 'granted' && (backgroundRef.current === 'prompt' || backgroundRef.current === 'denied')) {
        refreshBackground();
      }
    });
    return () => {
      alive = false;
      appState.remove();
    };
  }, [applyPermission, refreshBackground]);

  useEffect(() => {
    if (permission !== 'granted' || background !== 'unknown') return;
    Location.getBackgroundPermissionsAsync().then(
      (res) => setBackground(toBackgroundPermission(res)),
      () => setBackground('denied'),
    );
  }, [permission, background]);

  const requestPermission = useCallback(async () => {
    setPermission('requesting');
    try {
      applyPermission(await Location.requestForegroundPermissionsAsync());
    } catch {
      setPermission('denied');
    }
  }, [applyPermission]);

  /** No Android 11+ o sistema abre os ajustes; a resposta é relida ao voltar ao app. */
  const requestBackgroundPermission = useCallback(async () => {
    setBackground('requesting');
    try {
      const res = await Location.requestBackgroundPermissionsAsync();
      setBackground(res.granted ? 'granted' : 'denied');
    } catch {
      setBackground('denied');
    }
  }, []);

  const openSettings = useCallback(() => {
    Linking.openSettings().catch(() => {});
  }, []);

  const retry = useCallback(() => setRetryToken((t) => t + 1), []);

  const handleLocation = useCallback((loc: Location.LocationObject) => {
    const { latitude, longitude, accuracy } = loc.coords;
    const usable = accuracy !== null && accuracy <= MAX_ACCURACY_M;
    setHasFix(usable);
    // Pontos em lote (segundo plano) valem pelo estado da corrida no instante da captura.
    const at = Math.min(loc.timestamp, Date.now());
    const log = countingLogRef.current;
    const counting = countingAt(log, at) && !reachedRef.current;
    const anchor = trackRef.current.anchor;
    if (usable && counting && anchor && resumedBetween(log, anchor.at, at)) {
      // Primeiro ponto após iniciar/retomar: a âncora anterior à pausa não vale.
      trackRef.current = reanchorGpsTrack(trackRef.current, null);
    }
    const prev = trackRef.current;
    const next = addGpsPoint(prev, { latitude, longitude, accuracy, at }, counting);
    if (next === prev) return;
    setEverFixed(true);
    trackRef.current = next;
    setTrack(next);
    const nextRoute = updateRoute(routeRef.current, prev, next);
    if (nextRoute !== routeRef.current) {
      routeRef.current = nextRoute;
      setRoute(nextRoute);
    }
    const target = targetRef.current;
    if (target !== undefined && !reachedRef.current && counting && next.distanceM >= target) {
      reachedRef.current = true;
      onTargetRef.current?.(at);
    }
  }, []);

  const useBackground = background === 'granted';
  useEffect(() => {
    if (!active || permission !== 'granted') return;
    let cancelled = false;
    let stopSource: (() => void) | null = null;

    const startForeground = async () => {
      const sub = await Location.watchPositionAsync(WATCH_OPTIONS, handleLocation, (reason) => {
        if (!cancelled) setError(reason);
      });
      if (cancelled) sub.remove();
      else stopSource = () => sub.remove();
    };

    const startBackground = async () => {
      const unsubscribe = subscribeBackgroundLocation((locations) => locations.forEach(handleLocation));
      try {
        await startBackgroundLocation();
      } catch (e) {
        unsubscribe();
        throw e;
      }
      const stop = () => {
        unsubscribe();
        stopBackgroundLocation();
      };
      if (cancelled) stop();
      else {
        stopSource = stop;
        setBackgroundRunning(true);
      }
    };

    (async () => {
      try {
        const enabled = await Location.hasServicesEnabledAsync();
        if (cancelled) return;
        setServicesOff(!enabled);
        if (!enabled) return;
        setError(null);
        if (useBackground) {
          try {
            await startBackground();
            return;
          } catch {
            // Ex.: serviço em primeiro plano recusado pelo sistema — segue só com o app aberto.
            if (cancelled) return;
          }
        }
        await startForeground();
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Falha ao iniciar o GPS.');
      }
    })();

    // Ao voltar dos ajustes do sistema, tenta de novo (serviço de localização reativado).
    const appState = AppState.addEventListener('change', (s) => {
      if (s === 'active' && stopSource === null) setRetryToken((t) => t + 1);
    });

    return () => {
      cancelled = true;
      stopSource?.();
      setBackgroundRunning(false);
      appState.remove();
    };
  }, [active, permission, useBackground, retryToken, handleLocation]);

  let status: GpsStatus = permission;
  if (permission === 'granted') {
    if (servicesOff) status = 'servicesOff';
    else if (error) status = 'error';
    else status = hasFix ? 'ready' : 'searching';
  }

  return {
    status,
    track,
    /** Segmentos do trajeto medido (para o mapa). */
    route: route.segments,
    /** O GPS chegou a obter posição nesta corrida (distância/ritmo medidos são válidos). */
    used: permission === 'granted' && everFixed,
    background,
    /** Rastreio ativo via task de segundo plano (continua com a tela apagada). */
    backgroundRunning,
    error,
    requestPermission,
    requestBackgroundPermission,
    openSettings,
    retry,
  };
}

export type GpsTracker = ReturnType<typeof useGpsTracker>;
