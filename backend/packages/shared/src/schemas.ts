import { z } from 'zod';
import {
  BILL_POLICIES,
  DRINKING_CAPACITIES,
  FAV_DRINKS,
  FAV_FOODS,
  GENDERS,
  MESSAGE_TYPES,
  NEGATIVE_FLAGS,
  POSITIVE_BADGES,
  REPORT_REASONS,
  STYLE_TAGS,
  SWIPE_ACTIONS,
  TIME_SLOTS,
  VIBE_CATEGORIES,
} from './enums';

export const OtpRequestSchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^(\+84|0)[35789]\d{8}$/, 'Số điện thoại Việt Nam không hợp lệ'),
});
export type OtpRequestDto = z.infer<typeof OtpRequestSchema>;

export const OtpVerifySchema = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^(\+84|0)[35789]\d{8}$/, 'Số điện thoại Việt Nam không hợp lệ'),
  code: z.string().trim().length(6, 'Mã OTP gồm 6 chữ số'),
});
export type OtpVerifyDto = z.infer<typeof OtpVerifySchema>;

export const GoogleAuthSchema = z.object({
  idToken: z.string().min(10),
  email: z.string().email().optional(),
  displayName: z.string().min(2).max(80).optional(),
});
export type GoogleAuthDto = z.infer<typeof GoogleAuthSchema>;

export const RefreshTokenSchema = z.object({
  refreshToken: z.string().min(20),
});
export type RefreshTokenDto = z.infer<typeof RefreshTokenSchema>;

export const OptionalRefreshTokenSchema = z.object({
  refreshToken: z.string().min(20).optional(),
});
export type OptionalRefreshTokenDto = z.infer<typeof OptionalRefreshTokenSchema>;

export const VerifyAgeKycSchema = z.object({
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày sinh phải có định dạng YYYY-MM-DD'),
  displayName: z.string().trim().min(2).max(80).optional(),
  gender: z.enum(GENDERS).optional(),
  drinkingCapacity: z.enum(DRINKING_CAPACITIES).optional(),
  favDrinks: z.array(z.enum(FAV_DRINKS)).max(3).optional(),
  favFoods: z.array(z.enum(FAV_FOODS)).max(5).optional(),
  styleTags: z.array(z.enum(STYLE_TAGS)).max(3).optional(),
  gpsConsent: z.boolean().default(true),
  kycConsent: z.boolean().default(true),
  kycGesture: z.string().trim().max(50).optional(),
  kycSelfieUrl: z.string().url().optional(),
});
export type VerifyAgeKycDto = z.infer<typeof VerifyAgeKycSchema>;

export const UpdateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  gender: z.enum(GENDERS).optional(),
  jobTitle: z.string().trim().max(100).optional(),
  avatarUrl: z.string().url().optional(),
  photos: z.array(z.string().url()).min(1).max(4).optional(),
  drinkingCapacity: z.enum(DRINKING_CAPACITIES).optional(),
  favDrinks: z.array(z.enum(FAV_DRINKS)).max(3).optional(),
  favFoods: z.array(z.enum(FAV_FOODS)).max(5).optional(),
  styleTags: z.array(z.enum(STYLE_TAGS)).max(3).optional(),
});
export type UpdateProfileDto = z.infer<typeof UpdateProfileSchema>;

export const UpsertLiveSessionSchema = z.object({
  timeSlot: z.enum(TIME_SLOTS),
  vibeCategory: z.enum(VIBE_CATEGORIES),
  billPolicy: z.enum(BILL_POLICIES),
  statusQuote: z.string().trim().max(140).optional().default(''),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  districtName: z.string().trim().max(100).optional(),
  searchRadiusMeters: z.number().int().min(1000).max(15000).default(3000),
  tonightSelfieUrl: z.string().url('URL ảnh check-in tối nay không hợp lệ').optional(),
});
export type UpsertLiveSessionDto = z.infer<typeof UpsertLiveSessionSchema>;

export const DiscoveryQuerySchema = z.object({
  radius: z.coerce.number().int().min(1000).max(15000).default(3000),
  vibe: z.union([z.literal('all'), z.enum(VIBE_CATEGORIES)]).default('all'),
  timeSlot: z.union([z.literal('all'), z.enum(TIME_SLOTS)]).default('all'),
  gender: z.union([z.literal('all'), z.enum(GENDERS)]).default('all'),
  kycOnly: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => v === true || v === 'true')
    .default(false),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type DiscoveryQueryDto = z.infer<typeof DiscoveryQuerySchema>;

export const CreateSwipeSchema = z.object({
  targetId: z.string().uuid(),
  action: z.enum(SWIPE_ACTIONS),
  inviteNote: z.string().trim().max(100).optional(),
});
export type CreateSwipeDto = z.infer<typeof CreateSwipeSchema>;

export const CreateGroupTableSchema = z.object({
  title: z.string().trim().min(5).max(140),
  venueId: z.string().uuid().optional(),
  venueNameCustom: z.string().trim().min(2).max(150),
  venueAddress: z.string().trim().max(300).optional(),
  tableNumber: z.string().trim().max(30).optional(),
  vibeCategory: z.enum(VIBE_CATEGORIES).default('seafood_street'),
  billPolicy: z.enum(BILL_POLICIES).default('campuchia'),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  currentMembers: z.number().int().min(1).max(10).default(2),
  maxSlots: z.number().int().min(1).max(6),
  estimatedBillVnd: z.number().int().min(20000).max(50000000).optional(),
  description: z.string().trim().max(400).optional(),
  meetAt: z.string().datetime().optional(),
});
export type CreateGroupTableDto = z.infer<typeof CreateGroupTableSchema>;

export const CreateTableRequestSchema = z.object({
  note: z.string().trim().max(140).optional(),
});
export type CreateTableRequestDto = z.infer<typeof CreateTableRequestSchema>;

export const DecideTableRequestSchema = z.object({
  status: z.enum(['approved', 'rejected']),
});
export type DecideTableRequestDto = z.infer<typeof DecideTableRequestSchema>;

export const ConfirmVenueSchema = z.object({
  venueId: z.string().uuid(),
  scheduledTime: z.string().datetime(),
});
export type ConfirmVenueDto = z.infer<typeof ConfirmVenueSchema>;

export const SendMessageSchema = z.object({
  roomType: z.enum(['match', 'table']).default('match'),
  msgType: z.enum(MESSAGE_TYPES).default('text'),
  content: z.string().trim().min(1).max(1000),
  metadata: z.record(z.unknown()).optional(),
});
export type SendMessageDto = z.infer<typeof SendMessageSchema>;

export const BillSplitSchema = z.object({
  roomType: z.enum(['match', 'table']).default('match'),
  totalAmountVnd: z.number().int().min(1000).max(500000000),
  participantCount: z.number().int().min(2).max(20),
  customSharesVnd: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(60),
        amountVnd: z.number().int().min(0),
      }),
    )
    .optional(),
  bankId: z.string().trim().min(2).max(20),
  accountNumber: z.string().trim().regex(/^[0-9A-Za-z]{4,30}$/),
  accountName: z.string().trim().min(2).max(100),
  description: z.string().trim().max(50).default('Chia bill Yemata'),
});
export type BillSplitDto = z.infer<typeof BillSplitSchema>;

export const CreateSafetyLinkSchema = z.object({
  matchId: z.string().uuid().optional(),
  tableId: z.string().uuid().optional(),
  venueName: z.string().trim().min(2).max(150).optional(),
  venueAddress: z.string().trim().max(300).optional(),
  checkInNow: z.boolean().default(false),
});
export type CreateSafetyLinkDto = z.infer<typeof CreateSafetyLinkSchema>;

const POSITIVE_BADGE_ALIASES: Record<string, (typeof POSITIVE_BADGES)[number]> = {
  punctual: 'punctual',
  'đúng giờ': 'punctual',
  fair_split: 'fair_split',
  'sòng phẳng': 'fair_split',
  no_pressure: 'no_pressure',
  'không ép uống': 'no_pressure',
  'lịch sự': 'no_pressure',
  fun_vibe: 'fun_vibe',
  'vui vẻ': 'fun_vibe',
};

const NEGATIVE_FLAG_ALIASES: Record<string, (typeof NEGATIVE_FLAGS)[number]> = {
  no_show: 'no_show',
  'bom kèo': 'no_show',
  forced_drinking: 'forced_drinking',
  'ép uống': 'forced_drinking',
  booking_bar_scam: 'booking_bar_scam',
  'chim mồi': 'booking_bar_scam',
  harassment: 'harassment',
  'quấy rối': 'harassment',
};

export const CreateReviewSchema = z.object({
  didMeet: z.boolean(),
  positiveBadges: z
    .preprocess((val) => {
      if (!Array.isArray(val)) return [];
      const mapped = val.map((item) =>
        typeof item === 'string'
          ? POSITIVE_BADGE_ALIASES[item.trim().toLowerCase()] ?? item
          : item,
      );
      return Array.from(new Set(mapped)).slice(0, 3);
    }, z.array(z.enum(POSITIVE_BADGES)).max(3))
    .default([]),
  negativeFlag: z.preprocess((val) => {
    if (typeof val !== 'string' || !val.trim()) return undefined;
    const normalized = val.trim().toLowerCase();
    if (normalized in NEGATIVE_FLAG_ALIASES) {
      return NEGATIVE_FLAG_ALIASES[normalized];
    }
    if (normalized === 'trải nghiệm kém') {
      return undefined;
    }
    return val;
  }, z.enum(NEGATIVE_FLAGS).optional()),
});
export type CreateReviewDto = z.infer<typeof CreateReviewSchema>;

/**
 * Per-step machine-measured evidence from the on-device liveness engine (MediaPipe).
 * The server re-checks these numbers against the challenge it issued so that a
 * client which merely "waits" or performs the wrong gesture can never pass.
 */
export const LivenessStepEvidenceSchema = z.object({
  code: z.string().trim().min(2).max(50),
  durationMs: z.coerce.number().int().min(0).max(120_000),
  framesObserved: z.coerce.number().int().min(0).max(5_000),
  /** turn_left_right: max yaw reached to each side (degrees, absolute). */
  yawLeftMaxDeg: z.coerce.number().min(0).max(90).optional(),
  yawRightMaxDeg: z.coerce.number().min(0).max(90).optional(),
  /** blink_twice: number of full close→open blink cycles detected. */
  blinkCount: z.coerce.number().int().min(0).max(50).optional(),
  /** smile_natural: peak mouthSmile blendshape (0..1). */
  smileScore: z.coerce.number().min(0).max(1).optional(),
  /** Hand gestures: peak classifier confidence for the REQUIRED gesture (0..1). */
  gestureScore: z.coerce.number().min(0).max(1).optional(),
  /** wave_hand: horizontal wrist travel normalised to frame width (0..1). */
  waveAmplitude: z.coerce.number().min(0).max(1).optional(),
  /** Frames where a DIFFERENT gesture/action than required was detected. */
  wrongActionFrames: z.coerce.number().int().min(0).max(5_000).optional(),
});
export type LivenessStepEvidence = z.infer<typeof LivenessStepEvidenceSchema>;

const LivenessTelemetryShape = {
  completedSteps: z
    .array(z.string().trim().min(2).max(50))
    .min(2, 'Cần hoàn tất đủ các bước quét khuôn mặt theo hướng dẫn')
    .max(6),
  capturedViaCamera: z.boolean().refine((v) => v === true, {
    message: 'Bắt buộc quét trực tiếp từ Camera (không chấp nhận ảnh tĩnh từ thư viện).',
  }),
  faceDetected: z.boolean().refine((v) => v === true, {
    message: 'Không phát hiện khuôn mặt rõ ràng trong khung hình.',
  }),
  livenessFramesCount: z.coerce
    .number()
    .int()
    .min(3, 'Cần tối thiểu 3 khung hình chuyển động liên tiếp từ Camera.')
    .max(5_000),
  motionScore: z.coerce.number().min(0).max(1),
  /** Identifier of the on-device engine, e.g. "mediapipe-tasks-vision@0.10". */
  livenessEngine: z.string().trim().min(2).max(60),
  /** Total wall-clock duration of the scan (ms). */
  scanDurationMs: z.coerce.number().int().min(0).max(600_000),
  /** True if more than one face was ever seen during the scan. */
  multipleFacesDetected: z.boolean().default(false),
  stepEvidence: z
    .array(LivenessStepEvidenceSchema)
    .min(2, 'Thiếu bằng chứng từng bước quét khuôn mặt.')
    .max(6),
};

export const LivenessTelemetrySchema = z.object(LivenessTelemetryShape);
export type LivenessTelemetryDto = z.infer<typeof LivenessTelemetrySchema>;

export const VerifyKycLivenessSchema = z.object({
  sessionId: z.string().trim().min(16).max(128),
  selfieUrl: z.string().url('URL ảnh quét khuôn mặt không hợp lệ'),
  ...LivenessTelemetryShape,
  kycConsent: z.boolean().default(true),
  gpsConsent: z.boolean().default(true),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày sinh phải có định dạng YYYY-MM-DD')
    .optional(),
  displayName: z.string().trim().min(2).max(80).optional(),
  gender: z.enum(GENDERS).optional(),
});
export type VerifyKycLivenessDto = z.infer<typeof VerifyKycLivenessSchema>;

export const CompleteKycHandoffSchema = z.object({
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày sinh phải có định dạng YYYY-MM-DD')
    .optional(),
  displayName: z.string().trim().min(2).max(80).optional(),
  gender: z.enum(GENDERS).optional(),
  gpsConsent: z.boolean().default(true),
  kycConsent: z.boolean().default(true),
  kycSelfieUrl: z.string().url('URL ảnh Selfie KYC không hợp lệ'),
  /** REQUIRED: on-device liveness evidence (a bare selfie URL can no longer grant KYC). */
  liveness: LivenessTelemetrySchema,
});
export type CompleteKycHandoffDto = z.infer<typeof CompleteKycHandoffSchema>;

export const GeoQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().int().min(500).max(15000).optional(),
  vibe: z.union([z.literal('all'), z.enum(VIBE_CATEGORIES)]).optional(),
});
export type GeoQueryDto = z.infer<typeof GeoQuerySchema>;

export const MidpointQuerySchema = z.object({
  latA: z.coerce.number().min(-90).max(90),
  lngA: z.coerce.number().min(-180).max(180),
  latB: z.coerce.number().min(-90).max(90),
  lngB: z.coerce.number().min(-180).max(180),
  vibe: z.union([z.literal('all'), z.enum(VIBE_CATEGORIES)]).optional(),
});
export type MidpointQueryDto = z.infer<typeof MidpointQuerySchema>;

export const CreateReportSchema = z.object({
  reportedUserId: z.string().uuid(),
  matchId: z.string().uuid().optional(),
  venueId: z.string().uuid().optional(),
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(500).optional(),
  blockUser: z.boolean().default(true),
});
export type CreateReportDto = z.infer<typeof CreateReportSchema>;

export const CreateBlockSchema = z.object({
  blockedUserId: z.string().uuid(),
});
export type CreateBlockDto = z.infer<typeof CreateBlockSchema>;

