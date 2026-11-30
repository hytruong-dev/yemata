import { describe, expect, it } from 'vitest';
import {
  computeMidpoint,
  formatPublicDistance,
  fuzzCoordinatesForSession,
  haversineDistanceMeters,
} from './geo-fuzzing.util';

describe('Geo-Fuzzing & Distance Privacy (FR-05 BR-05.1)', () => {
  const district1 = { lat: 10.7769, lng: 106.7009 };

  it('produces a deterministic offset strictly between 200m and 400m per session', () => {
    const seed = 'session-1234-abcd';
    const fuzzedA = fuzzCoordinatesForSession(district1, seed);
    const fuzzedB = fuzzCoordinatesForSession(district1, seed);

    expect(fuzzedA).toEqual(fuzzedB);
    expect(fuzzedA).not.toEqual(district1);

    const offsetMeters = haversineDistanceMeters(district1, fuzzedA);
    expect(offsetMeters).toBeGreaterThanOrEqual(195);
    expect(offsetMeters).toBeLessThanOrEqual(405);
  });

  it('produces different fuzzed coordinates for different sessions', () => {
    const f1 = fuzzCoordinatesForSession(district1, 'session-A');
    const f2 = fuzzCoordinatesForSession(district1, 'session-B');
    expect(f1).not.toEqual(f2);
  });

  it('formats nearby distance (< 500m) without revealing exact proximity', () => {
    expect(formatPublicDistance(120)).toEqual({
      distanceKm: 0.5,
      distanceLabel: '< 500m',
    });
    expect(formatPublicDistance(840)).toEqual({
      distanceKm: 0.8,
      distanceLabel: 'Cách ~0.8 km',
    });
  });

  it('computes accurate midpoint between two HCMC users', () => {
    const userA = { lat: 10.77, lng: 106.69 };
    const userB = { lat: 10.79, lng: 106.71 };
    expect(computeMidpoint(userA, userB)).toEqual({ lat: 10.78, lng: 106.7 });
  });
});

