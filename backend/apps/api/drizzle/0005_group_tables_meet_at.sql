-- =============================================================================
-- YÊMATA Migration 0005 — Group table meetup time
-- Design v3 Ghép bàn shows "19:00" as giờ hẹn, distinct from expires_at TTL.
-- =============================================================================

ALTER TABLE group_tables
  ADD COLUMN IF NOT EXISTS meet_at TIMESTAMPTZ;
