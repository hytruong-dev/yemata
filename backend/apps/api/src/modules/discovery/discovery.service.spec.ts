import { describe, expect, it } from 'vitest';
import { computeDiscoveryScore } from './discovery.service';

describe('Discovery Ranking Score (FR-04 BR-04.2)', () => {
  it('computes exact weighted formula 0.35*dist + 0.30*vibe + 0.20*time + 0.15*trust', () => {
    const perfect = computeDiscoveryScore({
      distanceMeters: 0,
      radiusMeters: 3000,
      candidateVibe: 'craft_beer',
      myVibe: 'craft_beer',
      candidateTimeSlot: 'now',
      myTimeSlot: 'now',
      trustScore: 90,
      isKycVerified: true, // +10 -> capped at 100
    });
    expect(perfect).toBe(100);
  });

  it('ranks same-vibe closer KYC candidate higher than farther mismatched candidate', () => {
    const closeMatch = computeDiscoveryScore({
      distanceMeters: 600,
      radiusMeters: 3000,
      candidateVibe: 'craft_beer',
      myVibe: 'craft_beer',
      candidateTimeSlot: 'now',
      myTimeSlot: 'now',
      trustScore: 95,
      isKycVerified: true,
    });
    const farMismatch = computeDiscoveryScore({
      distanceMeters: 2700,
      radiusMeters: 3000,
      candidateVibe: 'hotpot_spirits',
      myVibe: 'craft_beer',
      candidateTimeSlot: 'late_night',
      myTimeSlot: 'now',
      trustScore: 80,
      isKycVerified: false,
    });

    expect(closeMatch).toBeGreaterThan(farMismatch);
    expect(closeMatch).toBeCloseTo(93, 1);
  });
});

