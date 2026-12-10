import { describe, expect, it } from 'vitest';
import { LiveSessionService } from './live-session.service';

describe('LiveSession TTL Policy (FR-03 BR-03.2)', () => {
  // Pure helper test without DB/Redis side effects
  const service = new LiveSessionService(null as never, null as never, null as never, null as never);

  it('uses 6-hour TTL when turned on at 18:00 VN time (expires 00:00 VN)', () => {
    // 18:00 VN (UTC+7) = 11:00 UTC
    const now = new Date('2026-11-27T11:00:00Z');
    const expires = service.computeSessionExpiry(now);
    expect(expires.toISOString()).toBe('2026-11-27T17:00:00.000Z');
  });

  it('caps TTL at 03:00 AM next day VN time when turned on at 23:00 VN time', () => {
    // 23:00 VN (UTC+7) = 16:00 UTC -> 6h later would be 05:00 VN, capped at 03:00 VN (20:00 UTC)
    const now = new Date('2026-11-27T16:00:00Z');
    const expires = service.computeSessionExpiry(now);
    expect(expires.toISOString()).toBe('2026-11-27T20:00:00.000Z');
  });
});

