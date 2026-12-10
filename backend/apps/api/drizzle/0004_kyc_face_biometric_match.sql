-- =============================================================================
-- YÊMATA Migration 0004 — Face Biometric Enrollment & 1:1 Face Match Audit
-- - Stores the 128-d face descriptor captured at the FIRST successful liveness
--   scan (enrollment). Every later scan (re-verify, QR handoff, tonight check-in)
--   is compared 1:1 against this template.
-- - Biometric data is sensitive personal data under Decree 13/2023/ND-CP:
--   never exposed via API, deleted with the user (ON DELETE CASCADE / column on users).
-- =============================================================================

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS kyc_face_descriptor REAL[],
  ADD COLUMN IF NOT EXISTS kyc_face_enrolled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS kyc_face_mismatch_count INT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS kyc_face_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose VARCHAR(30) NOT NULL,          -- kyc_liveness | kyc_handoff | tonight_checkin
  outcome VARCHAR(20) NOT NULL,          -- enrolled | matched | mismatch | rejected
  distance REAL,
  similarity INT,
  detection_score REAL,
  reason VARCHAR(80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kyc_face_verifications_user_created
  ON kyc_face_verifications (user_id, created_at DESC);

