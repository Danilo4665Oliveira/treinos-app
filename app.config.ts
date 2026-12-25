import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Estende o app.json com valores vindos do ambiente (app.json não lê variáveis).
 * GOOGLE_MAPS_API_KEY: chave do Maps SDK for Android. Sem ela o mapa do trajeto
 * fica oculto no Android (o app mostra só os números); no iOS usa Apple Maps, sem chave.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY?.trim() || undefined;
  return {
    ...(config as ExpoConfig),
    plugins: [...(config.plugins ?? []), ['react-native-maps', { androidGoogleMapsApiKey: googleMapsApiKey }]],
    extra: { ...config.extra, androidGoogleMapsConfigured: Boolean(googleMapsApiKey) },
  };
};
