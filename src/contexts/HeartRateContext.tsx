import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { BleManager, Device, Subscription } from 'react-native-ble-plx';

import {
  getBleManager,
  hasBlePermissions,
  HR_MEASUREMENT_UUID,
  HR_SERVICE_UUID,
  requestBlePermissions,
} from '@/features/heartRate/ble/heartRateBle';
import { base64ToBytes, parseHeartRateMeasurement } from '@/features/heartRate/engine/heartRateMeasurement';
import { storage } from '@/services/storage';

const STORAGE_KEY = 'fitai.hr-device';
const SCAN_TIMEOUT_MS = 15_000;
const CONNECT_TIMEOUT_MS = 10_000;
const MAX_RETRY_DELAY_MS = 30_000;

export type HrConnectionStatus =
  | 'unavailable' // sem módulo nativo (Expo Go / web)
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected';

export interface HrDevice {
  id: string;
  name: string;
}

export interface ScannedHrDevice extends HrDevice {
  rssi: number | null;
}

export interface HrReading {
  bpm: number;
  at: number;
}

interface HeartRateContextValue {
  status: HrConnectionStatus;
  scanning: boolean;
  bluetoothOn: boolean;
  bpm: number | null;
  device: HrDevice | null;
  /** Último dispositivo conectado (reconectado automaticamente ao abrir o app). */
  savedDevice: HrDevice | null;
  scanResults: ScannedHrDevice[];
  error: string | null;
  startScan: () => Promise<void>;
  stopScan: () => void;
  connect: (device: HrDevice) => Promise<void>;
  disconnect: () => Promise<void>;
  forget: () => Promise<void>;
  /** Recebe cada leitura de BPM (para gravação das estatísticas da corrida). */
  subscribe: (listener: (reading: HrReading) => void) => () => void;
}

const HeartRateContext = createContext<HeartRateContextValue | null>(null);

function deviceName(d: Device): string {
  return d.name ?? d.localName ?? 'Cinta sem nome';
}

export function HeartRateProvider({ children }: { children: ReactNode }) {
  const [manager] = useState<BleManager | null>(() => getBleManager());
  const [status, setStatus] = useState<HrConnectionStatus>(manager ? 'idle' : 'unavailable');
  const [scanning, setScanning] = useState(false);
  const [bluetoothOn, setBluetoothOn] = useState(false);
  const [bpm, setBpm] = useState<number | null>(null);
  const [device, setDevice] = useState<HrDevice | null>(null);
  const [savedDevice, setSavedDevice] = useState<HrDevice | null>(null);
  const [scanResults, setScanResults] = useState<ScannedHrDevice[]>([]);
  const [error, setError] = useState<string | null>(null);

  const listeners = useRef(new Set<(reading: HrReading) => void>());
  const subs = useRef<Subscription[]>([]);
  const target = useRef<HrDevice | null>(null); // dispositivo que queremos manter conectado
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCount = useRef(0);
  const scanTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const connectRef = useRef<(d: HrDevice, auto: boolean) => Promise<void>>(async () => {});

  const clearSubs = useCallback(() => {
    subs.current.forEach((s) => s.remove());
    subs.current = [];
  }, []);

  const clearRetry = useCallback(() => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
    retryTimer.current = null;
  }, []);

  const scheduleReconnect = useCallback(() => {
    clearRetry();
    const d = target.current;
    if (!d) return;
    setStatus('reconnecting');
    const delay = Math.min(2_000 * 2 ** retryCount.current, MAX_RETRY_DELAY_MS);
    retryCount.current += 1;
    retryTimer.current = setTimeout(() => {
      if (target.current?.id === d.id) void connectRef.current(d, true);
    }, delay);
  }, [clearRetry]);

  const stopScan = useCallback(() => {
    if (scanTimer.current) clearTimeout(scanTimer.current);
    scanTimer.current = null;
    manager?.stopDeviceScan().catch(() => {});
    setScanning(false);
  }, [manager]);

  const connect = useCallback(
    async (d: HrDevice, auto = false) => {
      if (!manager) return;
      stopScan();
      clearRetry();
      clearSubs();
      const previous = target.current;
      if (previous && previous.id !== d.id) manager.cancelDeviceConnection(previous.id).catch(() => {});
      target.current = d;
      setError(null);
      setStatus(auto ? 'reconnecting' : 'connecting');
      try {
        if (!auto && !(await requestBlePermissions())) throw new Error('Permissão de Bluetooth negada.');
        const connected = await manager.connectToDevice(d.id, { timeout: CONNECT_TIMEOUT_MS });
        await connected.discoverAllServicesAndCharacteristics();
        if (target.current?.id !== d.id) return;

        subs.current.push(
          manager.onDeviceDisconnected(d.id, () => {
            clearSubs();
            setBpm(null);
            setDevice(null);
            if (target.current?.id === d.id) scheduleReconnect();
          }),
          manager.monitorCharacteristicForDevice(d.id, HR_SERVICE_UUID, HR_MEASUREMENT_UUID, (err, ch) => {
            if (err || !ch?.value) return;
            const m = parseHeartRateMeasurement(base64ToBytes(ch.value));
            if (!m || m.bpm <= 0 || m.sensorContact === 'no-contact') {
              setBpm(null);
              return;
            }
            setBpm(m.bpm);
            const reading = { bpm: m.bpm, at: Date.now() };
            listeners.current.forEach((l) => l(reading));
          }),
        );

        const known = { id: d.id, name: d.name || deviceName(connected) };
        retryCount.current = 0;
        setDevice(known);
        setSavedDevice(known);
        setStatus('connected');
        await storage.setJson(STORAGE_KEY, known);
      } catch (e) {
        if (target.current?.id !== d.id) return;
        clearSubs();
        if (auto) {
          scheduleReconnect();
        } else {
          target.current = null;
          setStatus('disconnected');
          setError(e instanceof Error ? e.message : 'Não foi possível conectar à cinta.');
        }
      }
    },
    [manager, stopScan, clearRetry, clearSubs, scheduleReconnect],
  );

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  // Estado do Bluetooth + reconexão automática ao último dispositivo.
  useEffect(() => {
    if (!manager) return;
    let cancelled = false;
    // Lê o dispositivo salvo a cada tentativa: se o usuário "esqueceu" a cinta, não reconecta.
    const tryAuto = async () => {
      if (cancelled || target.current) return;
      const saved = await storage.getJson<HrDevice>(STORAGE_KEY).catch(() => null);
      if (cancelled || !saved || target.current) return;
      if (await hasBlePermissions()) void connectRef.current(saved, true);
    };
    storage
      .getJson<HrDevice>(STORAGE_KEY)
      .then((d) => {
        if (!cancelled && d) setSavedDevice(d);
      })
      .catch(() => {});
    const sub = manager.onStateChange((s) => {
      const on = s === 'PoweredOn';
      setBluetoothOn(on);
      if (on) void tryAuto();
    }, true);
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, [manager]);

  // Encerra tudo ao desmontar.
  useEffect(
    () => () => {
      clearRetry();
      clearSubs();
    },
    [clearRetry, clearSubs],
  );

  const startScan = useCallback(async () => {
    if (!manager) return;
    setError(null);
    if (!(await requestBlePermissions())) {
      setError('Permissão de Bluetooth negada. Habilite nas configurações do sistema.');
      return;
    }
    if ((await manager.state()) !== 'PoweredOn') {
      setError('Ative o Bluetooth do celular para procurar a cinta.');
      return;
    }
    setScanResults([]);
    setScanning(true);
    manager
      .startDeviceScan([HR_SERVICE_UUID], null, (err, d) => {
        if (err) {
          setError(err.message);
          setScanning(false);
          return;
        }
        if (!d) return;
        setScanResults((prev) => {
          const item = { id: d.id, name: deviceName(d), rssi: d.rssi };
          const rest = prev.filter((p) => p.id !== d.id);
          return [...rest, item].sort((a, b) => (b.rssi ?? -999) - (a.rssi ?? -999));
        });
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Falha ao procurar dispositivos.');
        setScanning(false);
      });
    scanTimer.current = setTimeout(stopScan, SCAN_TIMEOUT_MS);
  }, [manager, stopScan]);

  const disconnect = useCallback(async () => {
    const d = target.current ?? device;
    target.current = null;
    clearRetry();
    clearSubs();
    setBpm(null);
    setDevice(null);
    setStatus(manager ? 'disconnected' : 'unavailable');
    if (manager && d) await manager.cancelDeviceConnection(d.id).catch(() => {});
  }, [device, manager, clearRetry, clearSubs]);

  const forget = useCallback(async () => {
    await disconnect();
    setSavedDevice(null);
    setStatus(manager ? 'idle' : 'unavailable');
    await storage.remove(STORAGE_KEY);
  }, [disconnect, manager]);

  const subscribe = useCallback((listener: (reading: HrReading) => void) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const value = useMemo<HeartRateContextValue>(
    () => ({
      status,
      scanning,
      bluetoothOn,
      bpm,
      device,
      savedDevice,
      scanResults,
      error,
      startScan,
      stopScan,
      connect: (d) => connect(d, false),
      disconnect,
      forget,
      subscribe,
    }),
    [status, scanning, bluetoothOn, bpm, device, savedDevice, scanResults, error, startScan, stopScan, connect, disconnect, forget, subscribe],
  );

  return <HeartRateContext.Provider value={value}>{children}</HeartRateContext.Provider>;
}

export function useHeartRate(): HeartRateContextValue {
  const ctx = useContext(HeartRateContext);
  if (!ctx) throw new Error('useHeartRate deve ser usado dentro de <HeartRateProvider>');
  return ctx;
}
