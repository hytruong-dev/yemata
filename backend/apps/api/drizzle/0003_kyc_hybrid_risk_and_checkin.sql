-- =============================================================================
-- YÊMATA Migration 0003 — Hybrid Face KYC (Risk-Based Re-verification)
-- + Optional "Chụp check-in tối nay" Live Badge on live_sessions
-- =============================================================================

-- 1. Risk-based Face KYC re-verification tracking on users
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS kyc_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS kyc_reverify_required BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS kyc_reverify_reason VARCHAR(50),
  ADD COLUMN IF NOT EXISTS last_device_hash VARCHAR(64);

-- Backfill kyc_verified_at for already-verified users so they aren't forced to re-verify immediately
UPDATE users
SET kyc_verified_at = COALESCE(kyc_consent_at, updated_at, NOW())
WHERE is_kyc_verified = TRUE AND kyc_verified_at IS NULL;

-- 2. Optional "Chụp check-in tối nay" (+Live Badge) on active Lên Đèn sessions
ALTER TABLE live_sessions
  ADD COLUMN IF NOT EXISTS tonight_verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS tonight_selfie_url TEXT;

