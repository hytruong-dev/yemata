import { createHash } from 'crypto';
import { ZOMATE_CONSTANTS } from '@zomate/shared';

export interface Coordinates {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_METERS = 6_371_000;

/**
 * Computes a deterministic session-scoped fuzzed coordinate offset between 200m and 400m
 * (FR-05 BR-05.1). Deterministic per sessionId so pins do NOT jump around on the Radar map,
 * while guaranteeing exact GPS coordinates are NEVER leaked to other users.
 */
export function fuzzCoordinatesForSession(
  exact: Coordinates,
  sessionSeed: string,
): Coordinates {
  const hash = createHash('sha256').update(sessionSeed).digest();
  // Map first 4 bytes -> [0, 1) for angle in [0, 2*PI)
  const angleNorm = hash.readUInt32BE(0) / 0xffffffff;
  // Map next 4 bytes -> [0, 1) for distance in [FUZZ_MIN_METERS, FUZZ_MAX_METERS]
  const distNorm = hash.readUInt32BE(4) / 0xffffffff;

  const bearingRad = angleNorm * 2 * Math.PI;
  const distanceMeters =
    ZOMATE_CONSTANTS.FUZZ_MIN_METERS +
    distNorm * (ZOMATE_CONSTANTS.FUZZ_MAX_METERS - ZOMATE_CONSTANTS.FUZZ_MIN_METERS);

  const deltaLat = (distanceMeters * Math.cos(bearingRad)) / EARTH_RADIUS_METERS;
  const latRad = (exact.lat * Math.PI) / 180;
  const cosLat = Math.max(Math.cos(latRad), 0.0001);
  const deltaLng = (distanceMeters * Math.sin(bearingRad)) / (EARTH_RADIUS_METERS * cosLat);

  const fuzzedLat = Number((exact.lat + (deltaLat * 180) / Math.PI).toFixed(6));
  const fuzzedLng = Number((exact.lng + (deltaLng * 180) / Math.PI).toFixed(6));

  return {
    lat: Math.max(-90, Math.min(90, fuzzedLat)),
    lng: Math.max(-180, Math.min(180, fuzzedLng)),
  };
}

/**
 * Haversine distance in meters between two WGS84 coordinates.
 */
export function haversineDistanceMeters(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Formats distance for public APIs per FR-05 BR-05.1:
 * Rounded to 0.1 km; displays "< 500m" label if closer than 500m.
 */
export function formatPublicDistance(distanceMeters: number): {
  distanceKm: number;
  distanceLabel: string;
} {
  const rawKm = distanceMeters / 1000;
  const roundedKm = Math.round(rawKm * 10) / 10;
  if (rawKm < ZOMATE_CONSTANTS.NEARBY_DISPLAY_MIN_KM) {
    return {
      distanceKm: ZOMATE_CONSTANTS.NEARBY_DISPLAY_MIN_KM,
      distanceLabel: '< 500m',
    };
  }
  return {
    distanceKm: roundedKm,
    distanceLabel: `Cách ~${roundedKm.toFixed(1)} km`,
  };
}

/**
 * Computes geographic midpoint between two users (FR-07 BR-07.1).
 */
export function computeMidpoint(a: Coordinates, b: Coordinates): Coordinates {
  return {
    lat: Number(((a.lat + b.lat) / 2).toFixed(6)),
    lng: Number(((a.lng + b.lng) / 2).toFixed(6)),
  };
}

