import type { PlayArea } from '@manhunt/types';
import type { Ref } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { useThemeColors } from '@/ui';
import { regionForArea } from '../rules/geo';
import { DARK_MAP_STYLE } from './dark-map-style';
import { useTranslation } from 'react-i18next';

export interface MapMarkerData {
  id: string;
  lat: number;
  lng: number;
  title: string;
  description?: string;
  /** A teammate, a runner's last ping, or someone of the other team outside the area. */
  kind: 'teammate' | 'ping' | 'exposed';
  /** A ping zone: the point is the center of a circle that holds the runner, not where they stand. */
  zoneRadiusMeters?: number;
}

export interface MatchMapProps {
  area: PlayArea;
  markers: MapMarkerData[];
  /** Color of the play area's border (my team's). */
  accentColor: string;
  /** The other team's color: for the ones of theirs caught outside the area. */
  rivalColor: string;
  /** To move the camera (see `useMapFollow`). */
  mapRef?: Ref<MapView>;
  /** The user dragged the map. */
  onPanDrag?: () => void;
}

/** The match map: play area, teammates, the latest ping (hunters) and anyone outside the area. */
export function MatchMap({
  area,
  markers,
  accentColor,
  rivalColor,
  mapRef,
  onPanDrag,
}: MatchMapProps) {
  const c = useThemeColors();
  const { t } = useTranslation();
  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialRegion={regionForArea(area)}
      onPanDrag={onPanDrag}
      showsUserLocation
      // Our own button instead (MapCameraButton): this one is Android only.
      showsMyLocationButton={false}
      showsCompass={false}
      toolbarEnabled={false}
      // Dark map: iOS has a built-in one; Android (Google Maps) needs a style.
      userInterfaceStyle="dark"
      customMapStyle={DARK_MAP_STYLE}
      accessibilityLabel={t('match.map')}
    >
      <Circle
        center={{ latitude: area.lat, longitude: area.lng }}
        radius={area.radiusMeters}
        strokeColor={accentColor}
        strokeWidth={2}
        fillColor={`${accentColor}1A`}
      />
      {markers.map((m) =>
        m.zoneRadiusMeters ? (
          // No pin: the center is not where the runner stands.
          <Circle
            key={`${m.kind}-${m.id}`}
            center={{ latitude: m.lat, longitude: m.lng }}
            radius={m.zoneRadiusMeters}
            strokeColor={c.runner}
            strokeWidth={2}
            fillColor={`${c.runner}33`}
          />
        ) : (
          <Marker
            key={`${m.kind}-${m.id}`}
            coordinate={{ latitude: m.lat, longitude: m.lng }}
            title={m.title}
            description={m.description}
            // Pinged players are runners; teammates share my team's color;
            // someone caught outside the area has the other team's color.
            pinColor={
              m.kind === 'ping'
                ? c.runner
                : m.kind === 'exposed'
                  ? rivalColor
                  : accentColor
            }
          />
        ),
      )}
    </MapView>
  );
}
