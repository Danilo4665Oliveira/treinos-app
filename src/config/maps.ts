import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Mapas: Apple Maps no iOS (sem chave); Google Maps no Android só com
 * GOOGLE_MAPS_API_KEY no build — sem a chave o SDK do Google derruba o app,
 * então o mapa nem é montado.
 */
export const mapsAvailable =
  Platform.OS === 'ios' ||
  (Platform.OS === 'android' && Constants.expoConfig?.extra?.androidGoogleMapsConfigured === true);
