import { describe, expect, it } from 'vitest';
import {
  calculateEqualBillSplit,
  checkContentModeration,
  isAdult,
  OptionalRefreshTokenSchema,
  roundUpToNearestThousand,
  VerifyAgeKycSchema,
  VerifyKycLivenessSchema,
} from '@yemata/shared';
import {
  evaluateKycRisk,
  hasCompletedOnboardingProfile,
} from '../../common/utils/kyc-risk.util';
import { FaceBiometricsService } from '../face-biometrics/face-biometrics.service';

describe('YÊMATA Shared Domain Rules (18+, Moderation, VietQR)', () => {
  it('enforces Vietnam Law 44/2019/QH14 >= 18 years old gate', () => {
    const today = new Date('2026-11-27T10:00:00Z');
    expect(isAdult('2008-11-27', today)).toBe(true); // Exact 18th birthday
    expect(isAdult('2008-11-28', today)).toBe(false); // 17y 364d -> blocked
    expect(isAdult('1998-05-10', today)).toBe(true);
  });

  it('blocks phone numbers, external links, and booking-bar/forced-drinking keywords', () => {
    expect(checkContentModeration('Tối nay làm 2 ly Craft Beer chill nhé').safe).toBe(true);
    expect(checkContentModeration('Gọi mình 0909123456 nhé').safe).toBe(false);
    expect(checkContentModeration('Add zalo.me/abc123 nha').safe).toBe(false);
    expect(checkContentModeration('Qua booking bar với mình nhé').safe).toBe(false);
    expect(checkContentModeration('Ai thua thi uống phạt 5 ly').safe).toBe(false);
  });

  it('rounds Campuchia bill split UP to nearest 1,000 VND and builds VietQR URL', () => {
    expect(roundUpToNearestThousand(142333)).toBe(143000);
    expect(roundUpToNearestThousand(150000)).toBe(150000);

    const split = calculateEqualBillSplit({
      totalAmountVnd: 500000,
      participantCount: 3,
      bankId: 'VCB',
      accountNumber: '0071001234567',
      accountName: 'NGUYEN MINH KHOA',
      description: 'Chia bill Yemata',
    });

    expect(split.perPersonVnd).toBe(167000);
    expect(split.vietQrUrl).toContain('https://img.vietqr.io/image/VCB-0071001234567-compact2.png');
    expect(split.vietQrUrl).toContain('amount=167000');
  });

  it('validates Face Liveness telemetry + stepEvidence and blocks spoof attempts', () => {
    const valid = VerifyKycLivenessSchema.safeParse({
      sessionId: '1234567890abcdef12345678',
      selfieUrl: 'http://localhost:4000/uploads/kyc/test.jpg',
      completedSteps: ['turn_left_right', 'thumbs_up'],
      capturedViaCamera: true,
      faceDetected: true,
      livenessFramesCount: 24,
      motionScore: 0.42,
      livenessEngine: 'mediapipe-tasks-vision@0.10',
      scanDurationMs: 5200,
      multipleFacesDetected: false,
      stepEvidence: [
        {
          code: 'turn_left_right',
          durationMs: 2400,
          framesObserved: 14,
          yawLeftMaxDeg: 22.1,
          yawRightMaxDeg: 23.4,
        },
        {
          code: 'thumbs_up',
          durationMs: 1800,
          framesObserved: 10,
          gestureScore: 0.89,
        },
      ],
      kycConsent: true,
      gpsConsent: true,
    });
    expect(valid.success).toBe(true);

    // Reject gallery upload (capturedViaCamera = false)
    const gallerySpoof = VerifyKycLivenessSchema.safeParse({
      sessionId: '1234567890abcdef12345678',
      selfieUrl: 'http://localhost:4000/uploads/kyc/test.jpg',
      completedSteps: ['turn_left_right', 'thumbs_up'],
      capturedViaCamera: false,
      faceDetected: true,
      livenessFramesCount: 10,
      motionScore: 0.35,
      livenessEngine: 'mediapipe-tasks-vision@0.10',
      scanDurationMs: 4000,
      stepEvidence: [
        { code: 'turn_left_right', durationMs: 2000, framesObserved: 5, yawLeftMaxDeg: 20, yawRightMaxDeg: 20 },
        { code: 'thumbs_up', durationMs: 1500, framesObserved: 5, gestureScore: 0.8 },
      ],
    });
    expect(gallerySpoof.success).toBe(false);

    // Reject payloads missing per-step machine-measured evidence
    const missingEvidence = VerifyKycLivenessSchema.safeParse({
      sessionId: '1234567890abcdef12345678',
      selfieUrl: 'http://localhost:4000/uploads/kyc/test.jpg',
      completedSteps: ['turn_left_right', 'thumbs_up'],
      capturedViaCamera: true,
      faceDetected: true,
      livenessFramesCount: 8,
      motionScore: 0.4,
    });
    expect(missingEvidence.success).toBe(false);
  });

  it('compares 128-d face descriptors accurately with strict 0.50 threshold', () => {
    const svc = new FaceBiometricsService(null as never, null as never, null as never);
    const owner = Array.from({ length: 128 }, (_, i) => Math.sin(i) * 0.1);
    // Slight lighting/pose noise -> euclidean distance ~0.23 <= 0.50 -> matched
    const samePerson = owner.map((v, i) => v + ((i % 2 === 0 ? 1 : -1) * 0.02));
    const sameCmp = svc.compareDescriptors(owner, samePerson);
    expect(sameCmp.matched).toBe(true);
    expect(sameCmp.distance).toBeLessThanOrEqual(0.5);
    expect(sameCmp.similarity).toBeGreaterThanOrEqual(70);

    // Different person -> euclidean distance ~0.79 > 0.50 -> rejected
    const otherPerson = owner.map((v, i) => v + ((i % 3 === 0 ? 1 : -1) * 0.07));
    const diffCmp = svc.compareDescriptors(owner, otherPerson);
    expect(diffCmp.matched).toBe(false);
    expect(diffCmp.distance).toBeGreaterThan(0.5);
  });

  it('evaluates Hybrid Risk-Based Re-verification triggers (avatar, new_device, >14d, low trust)', () => {
    const now = new Date('2026-12-10T10:00:00Z');
    // Healthy verified user -> 1-tap allowed
    expect(
      evaluateKycRisk(
        {
          is_kyc_verified: true,
          kyc_verified_at: '2026-12-08T10:00:00Z',
          kyc_reverify_required: false,
          kyc_reverify_reason: null,
          trust_score: 95,
        },
        now,
      ),
    ).toMatchObject({ kycReverifyRequired: false, requiresFaceKyc: false });

    // >14 days inactivity -> requires re-verify
    expect(
      evaluateKycRisk(
        {
          is_kyc_verified: true,
          kyc_verified_at: '2026-11-20T10:00:00Z',
          kyc_reverify_required: false,
          kyc_reverify_reason: null,
          trust_score: 100,
        },
        now,
      ),
    ).toMatchObject({ kycReverifyRequired: true, kycReverifyReason: 'inactivity_14d' });

    // Trust score < 80 -> requires re-verify
    expect(
      evaluateKycRisk(
        {
          is_kyc_verified: true,
          kyc_verified_at: '2026-12-09T10:00:00Z',
          kyc_reverify_required: false,
          kyc_reverify_reason: null,
          trust_score: 75,
        },
        now,
      ),
    ).toMatchObject({ kycReverifyRequired: true, kycReverifyReason: 'low_trust_score' });

    // Avatar changed flag -> requires re-verify
    expect(
      evaluateKycRisk(
        {
          is_kyc_verified: true,
          kyc_verified_at: '2026-12-09T10:00:00Z',
          kyc_reverify_required: true,
          kyc_reverify_reason: 'avatar_changed',
          trust_score: 100,
        },
        now,
      ),
    ).toMatchObject({ kycReverifyRequired: true, kycReverifyReason: 'avatar_changed' });

    // Legacy verified account without biometric face enrollment -> requires 1-time enrollment
    expect(
      evaluateKycRisk(
        {
          is_kyc_verified: true,
          kyc_verified_at: '2026-12-09T10:00:00Z',
          kyc_face_enrolled_at: null,
          kyc_reverify_required: false,
          kyc_reverify_reason: null,
          trust_score: 100,
        },
        now,
      ),
    ).toMatchObject({ kycReverifyRequired: true, kycReverifyReason: 'face_enrollment_required' });

    // Face mismatch lock flag -> requires owner re-verify
    expect(
      evaluateKycRisk(
        {
          is_kyc_verified: true,
          kyc_verified_at: '2026-12-09T10:00:00Z',
          kyc_face_enrolled_at: '2026-12-09T10:00:00Z',
          kyc_reverify_required: true,
          kyc_reverify_reason: 'face_mismatch',
          trust_score: 100,
        },
        now,
      ),
    ).toMatchObject({ kycReverifyRequired: true, kycReverifyReason: 'face_mismatch' });
  });

  it('detects onboarding profile completion across OTP placeholder and Google accounts', () => {
    // New OTP user: placeholder Yemata_XXXX & 2099-01-01 DOB -> incomplete
    expect(
      hasCompletedOnboardingProfile({
        display_name: 'Yemata_8740',
        birth_date: '2099-01-01',
        fav_drinks: [],
        style_tags: [],
      }),
    ).toBe(false);

    // Real name (e.g. from Google) + valid DOB, but missing drinks/style tags -> incomplete
    expect(
      hasCompletedOnboardingProfile({
        display_name: 'Quang Hy',
        birth_date: '1998-05-10',
        fav_drinks: [],
        style_tags: ['chill_talk'],
      }),
    ).toBe(false);

    // Completed Hồ sơ Thần Cồn -> complete
    expect(
      hasCompletedOnboardingProfile({
        display_name: 'Quang Hy',
        birth_date: '1998-05-10',
        fav_drinks: ['craft_beer'],
        style_tags: ['chill_talk'],
      }),
    ).toBe(true);
  });

  it('supports cookie-fallback OptionalRefreshTokenSchema and atomic VerifyAgeKycSchema profile fields', () => {
    expect(OptionalRefreshTokenSchema.safeParse({}).success).toBe(true);
    expect(OptionalRefreshTokenSchema.safeParse({ refreshToken: 'short' }).success).toBe(false);
    expect(
      OptionalRefreshTokenSchema.safeParse({ refreshToken: 'v8xK2p9mQ1rT4yB7zL0nC3' }).success,
    ).toBe(true);

    const parsedAgeKyc = VerifyAgeKycSchema.safeParse({
      birthDate: '1998-05-10',
      displayName: 'Quang Hy',
      drinkingCapacity: 'moderate',
      favDrinks: ['craft_beer', 'cocktail'],
      styleTags: ['good_listener'],
      gpsConsent: true,
    });
    expect(parsedAgeKyc.success).toBe(true);
  });
});

