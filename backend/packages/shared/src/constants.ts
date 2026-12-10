export const YEMATA_CONSTANTS = {
  MIN_AGE: 18,

  // Trust Score Engine (FR-09 BR-09.3)
  DEFAULT_TRUST_SCORE: 85,
  MAX_TRUST_SCORE: 100,
  MIN_TRUST_SCORE: 0,
  KYC_TRUST_BONUS: 15,
  GOOD_REVIEW_BONUS: 2,
  NO_SHOW_PENALTY: 15,
  SHADOWBAN_THRESHOLD: 50,
  SHADOWBAN_DAYS: 7,
  SEVERE_REPORT_BAN_COUNT: 2,
  SEVERE_REPORT_REASONS: [
    'booking_bar_scam',
    'harassment',
    'forced_drinking',
  ] as const,

  // Live Session ("Lên Đèn") TTL & Privacy (FR-03 & NFR 5.2)
  LIVE_SESSION_TTL_HOURS: 6,
  LIVE_SESSION_EXTEND_HOURS: 2,
  LIVE_SESSION_CUTOFF_HOUR_LOCAL: 3, // 03:00 AM next day
  LIVE_SESSION_EXPIRY_REMINDER_MINUTES: 30,
  LIVE_SESSION_GPS_PURGE_HOURS: 24,

  // Location Fuzzing (FR-05 BR-05.1 — NON-NEGOTIABLE)
  FUZZ_MIN_METERS: 200,
  FUZZ_MAX_METERS: 400,
  NEARBY_DISPLAY_MIN_KM: 0.5,

  // Discovery Ranking Score Weights (FR-04 BR-04.2)
  DISCOVERY_WEIGHTS: {
    distance: 0.35,
    vibe: 0.3,
    time: 0.2,
    trust: 0.15,
  },

  // Rate Limits & Freemium Quotas (FR-04 BR-04.4 & Section 8.1)
  FREE_SWIPES_PER_HOUR: 50,
  FREE_SWIPES_PER_DAY: 30,
  FREE_MAX_RADIUS_METERS: 10_000,
  PLUS_MAX_RADIUS_METERS: 15_000,
  FREE_SUPER_INVITES_PER_DAY: 1,
  PLUS_SUPER_INVITES_PER_WEEK: 5,
  FREE_GROUP_TABLES_PER_DAY: 1,

  // Midpoint Venue Recommendations (FR-07 BR-07.2)
  MIDPOINT_VENUE_RADIUS_METERS: 1500,
  MIDPOINT_VENUE_LIMIT: 3,
  MIDPOINT_VENUE_MIN_RATING: 4.0,

  // Group Table & Meetup Lifecycle (FR-06, FR-07, FR-09)
  GROUP_TABLE_TTL_HOURS: 4,
  MEETUP_PROPOSAL_TTL_HOURS: 6,
  MEETUP_REMINDER_BEFORE_MINUTES: 30,
  REVIEW_PROMPT_DELAY_HOURS: 12,
  SAFETY_LINK_TTL_HOURS: 12,

  // Vietnam Law 44/2019/QH14 Mandatory Warnings
  LEGAL_WARNINGS: {
    UNDER_18: 'Người dưới 18 tuổi không được uống rượu, bia.',
    DONT_DRINK_AND_DRIVE: 'Đã uống rượu, bia — Không lái xe.',
  },

  // Chat Quick Replies (FR-08 BR-08.1)
  QUICK_REPLIES: [
    'Mình sắp tới trong 10p',
    'Đã vào bàn rồi nè',
    'Đặt giúp mình 1 ly trước nha',
  ],

  // KYC Random Gestures & Hybrid Risk-Based Face Liveness (FR-01 BR-01.3)
  // Every gesture below is machine-verifiable on-device (MediaPipe GestureRecognizer).
  KYC_GESTURES: ['thumbs_up', 'peace_sign', 'wave_hand', 'pointing_up'] as const,
  KYC_LIVENESS_MOVEMENTS: ['turn_left_right', 'blink_twice', 'smile_natural'] as const,
  KYC_LIVENESS_SESSION_TTL_SECONDS: 300,
  KYC_LIVENESS_MIN_FRAMES: 3,
  KYC_LIVENESS_MIN_MOTION_SCORE: 0.15,
  KYC_REVERIFY_INACTIVITY_DAYS: 14,
  KYC_REVERIFY_TRUST_THRESHOLD: 80,
  /** Minimum real wall-clock time a genuine 2-step liveness scan can take. */
  KYC_LIVENESS_MIN_DURATION_MS: 2500,
  /** Minimum head yaw (degrees) the user must reach on BOTH sides for turn_left_right. */
  KYC_LIVENESS_MIN_YAW_DEG: 15,
  /** Minimum on-device classifier confidence for hand gestures / smile. */
  KYC_LIVENESS_MIN_GESTURE_SCORE: 0.6,
  KYC_LIVENESS_MIN_SMILE_SCORE: 0.5,
  // Face biometric matching (128-d face descriptor, euclidean distance)
  /** Same person when distance <= threshold (industry default 0.6; YÊMATA uses a strict 0.5). */
  KYC_FACE_MATCH_THRESHOLD: 0.5,
  KYC_FACE_MIN_DETECTION_SCORE: 0.8,
  /** Face box must cover at least this fraction of the image width (not too far). */
  KYC_FACE_MIN_WIDTH_RATIO: 0.18,
  /** After N consecutive mismatches the account is flagged for re-verification. */
  KYC_FACE_MAX_MISMATCHES: 3,
  TONIGHT_LIVE_BADGE_LABEL: 'Vừa xác thực tối nay ✓',
} as const;

