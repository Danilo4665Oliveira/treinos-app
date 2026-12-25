import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { BleManager } from 'react-native-ble-plx';

/** Perfil padrão Bluetooth Heart Rate (qualquer cinta BLE padrão, ex.: Magene H64/H303). */
export const HR_SERVICE_UUID = '0000180d-0000-1000-8000-00805f9b34fb';
export const HR_MEASUREMENT_UUID = '00002a37-0000-1000-8000-00805f9b34fb';

let manager: BleManager | null | undefined;

/**
 * Instância única do BleManager. Retorna null quando o módulo nativo não existe
 * (Expo Go, web, simulador sem BLE) — o app segue funcionando sem a cinta.
 */
export function getBleManager(): BleManager | null {
  if (manager !== undefined) return manager;
  if (Platform.OS === 'web' || !NativeModules.BlePlx) return (manager = null);
  try {
    manager = new BleManager();
  } catch {
    manager = null;
  }
  return manager;
}

function androidPermissions() {
  const P = PermissionsAndroid.PERMISSIONS;
  return Number(Platform.Version) >= 31 ? [P.BLUETOOTH_SCAN, P.BLUETOOTH_CONNECT] : [P.ACCESS_FINE_LOCATION];
}

/** Pede as permissões de Bluetooth (Android 12+: SCAN/CONNECT; Android < 12: localização). iOS pede sozinho. */
export async function requestBlePermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const result = await PermissionsAndroid.requestMultiple(androidPermissions());
  return Object.values(result).every((r) => r === PermissionsAndroid.RESULTS.GRANTED);
}

/** Verifica sem pedir (usado na reconexão automática ao abrir o app). */
export async function hasBlePermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const checks = await Promise.all(androidPermissions().map((p) => PermissionsAndroid.check(p)));
  return checks.every(Boolean);
}
