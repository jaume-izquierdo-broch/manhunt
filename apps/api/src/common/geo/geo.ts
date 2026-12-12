const EARTH_RADIUS_METERS = 6_371_000;

export interface LatLng {
  lat: number;
  lng: number;
}

/** Great-circle distance in meters (haversine, spherical Earth). */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

const toDeg = (rad: number) => (rad * 180) / Math.PI;

/** The point `northMeters` north and `eastMeters` east of `from` (flat approximation: fine for a few hundred meters). */
export function offsetByMeters(
  from: LatLng,
  northMeters: number,
  eastMeters: number,
): LatLng {
  const lat = from.lat + toDeg(northMeters / EARTH_RADIUS_METERS);
  const lngPerMeter =
    toDeg(1 / EARTH_RADIUS_METERS) / Math.cos((from.lat * Math.PI) / 180);
  return {
    lat: Math.max(-90, Math.min(90, lat)),
    lng: from.lng + eastMeters * lngPerMeter,
  };
}
