import type { PlayArea } from '@manhunt/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type MapView from 'react-native-maps';
import { getRecentPosition } from '@/lib/location/device-location';
import { type LatLng, regionForArea } from './rules/geo';

const MOVE_MS = 500;
/** How close "center on me" gets (about street level). */
const CLOSE_ZOOM = 17;

/**
 * Where the match map looks. It starts following me; dragging the map stops
 * that so I can look around. `toggle` switches between two views: close up on
 * me (and following me from then on), and the whole play area. From a free
 * look-around it always goes to me first.
 */
export function useMapFollow(area: PlayArea | null, myPosition: LatLng | null) {
  const mapRef = useRef<MapView>(null);
  const [following, setFollowing] = useState(true);

  // Set at the start and whenever I ask to be centered: the next move also
  // zooms in.
  const zoomIn = useRef(true);

  const centerOn = useCallback((p: LatLng, duration = MOVE_MS) => {
    const center = { latitude: p.lat, longitude: p.lng };
    const close = zoomIn.current;
    zoomIn.current = false;
    mapRef.current?.animateCamera(
      close ? { center, zoom: CLOSE_ZOOM } : { center },
      { duration },
    );
  }, []);

  // Every new reading while following. The zoom stays as I left it, so I can
  // pinch in or out, except right after asking to be centered.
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
      zoomIn.current = true;
      setFollowing(true); // the effect above centers and zooms
    }
  };

  /** For the map's `onPanDrag`: only the user's own gestures fire it. */
  const stopFollowing = () => setFollowing(false);

  return { mapRef, following, toggle, stopFollowing };
}
