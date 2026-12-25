import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { mapsAvailable } from '@/config/maps';
import { colors, radius } from '@/theme';
import { routeRegion, type LatLng } from '../engine/route';

interface Props {
  segments: LatLng[][];
  /** Durante a corrida: a câmera acompanha o último ponto. */
  live?: boolean;
  height?: number;
}

/** Mapa do trajeto; retorna `null` quando não há mapa disponível (ex.: Android sem chave) ou sem pontos. */
export function RouteMap({ segments, live = false, height = 220 }: Props) {
  const mapRef = useRef<MapView>(null);
  const lastSegment = segments[segments.length - 1];
  const last = lastSegment?.[lastSegment.length - 1];
  const first = segments[0]?.[0];
  const region = useMemo(() => (live ? null : routeRegion(segments)), [live, segments]);
  // Ao vivo, a posição da montagem define a região inicial; depois a câmera segue o último ponto.
  const [initialLiveRegion] = useState(() => (last ? { ...last, latitudeDelta: 0.005, longitudeDelta: 0.005 } : null));

  useEffect(() => {
    if (live && last) mapRef.current?.animateCamera({ center: last }, { duration: 500 });
  }, [live, last]);

  const initialRegion = live ? initialLiveRegion : region;
  if (!mapsAvailable || !initialRegion) return null;

  return (
    <View style={[styles.wrap, { height }]}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        userInterfaceStyle="dark"
        pitchEnabled={false}
        toolbarEnabled={false}
        showsCompass={false}
        accessibilityLabel="Mapa do trajeto da corrida"
      >
        {segments.map((s, i) => (
          <Polyline
            key={i}
            coordinates={s}
            strokeColor={colors.accent}
            strokeWidth={5}
            lineCap="round"
            lineJoin="round"
          />
        ))}
        {first ? <Marker coordinate={first} pinColor="green" title="Início" /> : null}
        {!live && last ? <Marker coordinate={last} pinColor="red" title="Fim" /> : null}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
});
