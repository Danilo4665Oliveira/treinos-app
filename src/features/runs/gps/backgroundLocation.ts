import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

/**
 * Rastreio em segundo plano (tela apagada / app em background) da corrida por distância.
 *
 * A task é definida no escopo do módulo (importado no layout raiz), como exige o
 * expo-task-manager. As posições recebidas vão para os ouvintes registrados pela
 * tela de corrida; sem ouvinte (ex.: a tela foi fechada sem parar o rastreio),
 * as atualizações são encerradas para não vazar o serviço.
 */
export const RUN_LOCATION_TASK = 'fitai-run-location';

type Listener = (locations: Location.LocationObject[]) => void;
const listeners = new Set<Listener>();

TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(RUN_LOCATION_TASK, async ({ data, error }) => {
  if (error) return;
  if (listeners.size === 0) {
    await stopBackgroundLocation();
    return;
  }
  const locations = data?.locations ?? [];
  if (locations.length > 0) listeners.forEach((l) => l(locations));
});

export function subscribeBackgroundLocation(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const TASK_OPTIONS: Location.LocationTaskOptions = {
  accuracy: Location.Accuracy.Highest,
  timeInterval: 1_000,
  distanceInterval: 3,
  activityType: Location.ActivityType.Fitness,
  pausesUpdatesAutomatically: false,
  showsBackgroundLocationIndicator: true,
  foregroundService: {
    notificationTitle: 'Corrida em andamento',
    notificationBody: 'O FIT.AI está medindo sua distância e ritmo.',
    notificationColor: '#C6FF3D',
    killServiceOnDestroy: true,
  },
};

export async function startBackgroundLocation(): Promise<void> {
  await Location.startLocationUpdatesAsync(RUN_LOCATION_TASK, TASK_OPTIONS);
}

export async function stopBackgroundLocation(): Promise<void> {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(RUN_LOCATION_TASK)) {
      await Location.stopLocationUpdatesAsync(RUN_LOCATION_TASK);
    }
  } catch {
    // Task não registrada (ex.: nunca iniciou): nada a parar.
  }
}
