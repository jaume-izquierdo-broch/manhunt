import type { PlayArea } from '@manhunt/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type MapView from 'react-native-maps';
import { getRecentPosition } from '@/lib/location/device-location';
import { type LatLng, regionForArea } from './rules/geo';

const MOVE_MS = 500;

/**
 * Where the match map looks. It starts following me; dragging the map stops
 * that so I can look around, and `toggle` switches between following me and
 * showing the whole play area.
 */
export function useMapFollow(area: PlayArea | null, myPosition: LatLng | null) {
  const mapRef = useRef<MapView>(null);
  const [following, setFollowing] = useState(true);

  const centerOn = useCallback((p: LatLng, duration = MOVE_MS) => {
    mapRef.current?.animateCamera(
      { center: { latitude: p.lat, longitude: p.lng } },
      { duration },
    );
  }, []);

  // Every new reading while following. Only the center moves: the zoom stays.
  useEffect(() => {
    if (following && myPosition) centerOn(myPosition);
  }, [following, myPosition, centerOn]);

  // Back from a locked phone, the map still shows where I was: jump to where I
  // am now, without waiting for the next reading.
  useEffect(() => {
    if (!following) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      getRecentPosition()
        .then((p) => p && centerOn(p, 0))
        .catch(() => undefined);
    });
    return () => sub.remove();
  }, [following, centerOn]);

  const toggle = () => {
    if (following) {
      setFollowing(false);
      if (area) mapRef.current?.animateToRegion(regionForArea(area), MOVE_MS);
    } else {
      setFollowing(true); // the effect above centers it
    }
  };

  /** For the map's `onPanDrag`: only the user's own gestures fire it. */
  const stopFollowing = () => setFollowing(false);

  return { mapRef, following, toggle, stopFollowing };
}
