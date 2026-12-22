import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
} from '@yemata/shared';
import { CoordinatesDto, LegalWarningsDto } from './common-swagger.dto';

// ============================================================================
// 1. PROFILE (Hồ sơ Thần Cồn)
// ============================================================================

export class UpdateProfileSwaggerDto {
  @ApiPropertyOptional({ example: 'Minh Tuấn', minLength: 2, maxLength: 80 })
  displayName?: string;

  @ApiPropertyOptional({ enum: GENDERS, example: 'male' })
  gender?: string;

  @ApiPropertyOptional({ example: 'Senior Product Designer', maxLength: 100 })
  jobTitle?: string;

  @ApiPropertyOptional({ example: 'https://cdn.yemata.vn/avatars/tuan.jpg', format: 'uri' })
  avatarUrl?: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['https://cdn.yemata.vn/photos/1.jpg', 'https://cdn.yemata.vn/photos/2.jpg'],
    minItems: 1,
    maxItems: 4,
  })
  photos?: string[];

  @ApiPropertyOptional({ enum: DRINKING_CAPACITIES, example: 'moderate' })
  drinkingCapacity?: string;

  @ApiPropertyOptional({
    enum: FAV_DRINKS,
    isArray: true,
    maxItems: 3,
    example: ['craft_beer', 'cocktail'],
  })
  favDrinks?: string[];

  @ApiPropertyOptional({
    enum: FAV_FOODS,
    isArray: true,
    maxItems: 5,
    example: ['hotpot', 'bbq', 'seafood'],
  })
  favFoods?: string[];

  @ApiPropertyOptional({
    enum: STYLE_TAGS,
    isArray: true,
    maxItems: 3,
    example: ['no_pressure', 'good_listener'],
  })
  styleTags?: string[];
}

export class UserProfileResponseDto {
  @ApiProperty({ format: 'uuid', example: '11111111-1111-4111-8111-111111111111' })
  id!: string;

  @ApiPropertyOptional({ nullable: true, example: '+84909123456' })
  phone!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'tuan@yemata.vn' })
  email!: string | null;

  @ApiProperty({ example: 'Minh Tuấn' })
  displayName!: string;

  @ApiPropertyOptional({ nullable: true, example: '1997-05-15' })
  birthDate!: string | null;

  @ApiProperty({ example: 27 })
  age!: number;

  @ApiPropertyOptional({ nullable: true, enum: GENDERS, example: 'male' })
  gender!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Product Designer' })
  jobTitle!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'https://cdn.yemata.vn/avatars/tuan.jpg' })
  avatarUrl!: string | null;

  @ApiProperty({ type: [String], example: ['https://cdn.yemata.vn/photos/1.jpg'] })
  photos!: string[];

  @ApiProperty({ enum: DRINKING_CAPACITIES, example: 'moderate' })
  drinkingCapacity!: string;

  @ApiProperty({ type: [String], example: ['craft_beer', 'cocktail'] })
  favDrinks!: string[];

  @ApiProperty({ type: [String], example: ['hotpot', 'bbq', 'seafood'] })
  favFoods!: string[];

  @ApiProperty({ type: [String], example: ['no_pressure', 'good_listener'] })
  styleTags!: string[];

  @ApiProperty({
    example: { punctual: 5, fair_split: 4, fun_vibe: 6 },
    description: 'Số lần nhận được các huy hiệu tích cực từ bạn nhậu',
  })
  earnedBadges!: Record<string, number>;

  @ApiProperty({
    example: true,
    description: 'true khi đã hoàn tất Hồ sơ Thần Cồn (tên hiển thị, ngày sinh 18+, đồ uống & style)',
  })
  isProfileCompleted!: boolean;

  @ApiProperty({
    example: false,
    description: 'true nếu còn thiếu thông tin Hồ sơ Thần Cồn -> Frontend cần điều hướng onboarding',
  })
  requiresProfileSetup!: boolean;

  @ApiProperty({ example: true })
  isAdultVerified!: boolean;

  @ApiProperty({ example: true })
  isKycVerified!: boolean;

  @ApiPropertyOptional({ nullable: true, example: '2026-12-10T03:00:00.000Z' })
  kycVerifiedAt?: string | null;

  @ApiProperty({ example: false, description: 'true nếu hệ thống yêu cầu quét mặt nhanh lại theo rủi ro' })
  kycReverifyRequired!: boolean;

  @ApiPropertyOptional({
    nullable: true,
    enum: [
      'avatar_changed',
      'new_device',
      'inactivity_14d',
      'low_trust_score',
      'reported_suspicious',
      'face_mismatch',
      'face_enrollment_required',
    ],
    example: null,
  })
  kycReverifyReason?: string | null;

  @ApiProperty({ example: false, description: 'true nếu chưa KYC lần đầu hoặc đang bị yêu cầu re-verify' })
  requiresFaceKyc!: boolean;

  @ApiProperty({ example: 95 })
  trustScore!: number;

  @ApiProperty({ example: 'active' })
  accountStatus!: string;

  @ApiProperty({ example: 'free' })
  subscriptionTier!: string;

  @ApiProperty({ example: '2026-11-30T08:00:00.000Z' })
  createdAt!: string;

  @ApiPropertyOptional({ type: LegalWarningsDto })
  legalWarnings?: LegalWarningsDto;
}

export class DeleteAccountResponseDto {
  @ApiProperty({ example: true })
  deleted!: boolean;

  @ApiProperty({
    example:
      'Tài khoản và toàn bộ dữ liệu cá nhân (hồ sơ, vị trí, KYC, tin nhắn) đã được xóa vĩnh viễn theo Nghị định 13/2023/NĐ-CP.',
  })
  message!: string;
}

// ============================================================================
// 2. LIVE SESSION (Lên Đèn)
// ============================================================================

export class UpsertLiveSessionSwaggerDto {
  @ApiProperty({ enum: TIME_SLOTS, example: 'now', description: 'Khung giờ muốn đi nhậu' })
  timeSlot!: string;

  @ApiProperty({ enum: VIBE_CATEGORIES, example: 'craft_beer', description: 'Gu quán nhậu' })
  vibeCategory!: string;

  @ApiProperty({
    enum: BILL_POLICIES,
    example: 'campuchia',
    description: 'Nguyên tắc chia bill (Campuchia / Chủ kèo mời chầu 1 / Tìm kèo bao)',
  })
  billPolicy!: string;

  @ApiPropertyOptional({
    example: 'Đang thèm bia thủ công khu Quận 1, không ép uống nhé!',
    maxLength: 140,
    default: '',
  })
  statusQuote?: string;

  @ApiProperty({ example: 10.7769, minimum: -90, maximum: 90 })
  lat!: number;

  @ApiProperty({ example: 106.7009, minimum: -180, maximum: 180 })
  lng!: number;

  @ApiPropertyOptional({ example: 'Quận 1', maxLength: 100 })
  districtName?: string;

  @ApiPropertyOptional({
    example: 3000,
    minimum: 1000,
    maximum: 15000,
    default: 3000,
    description: 'Bán kính tìm kiếm (mét). Free tối đa 10.000m, Plus tối đa 15.000m.',
  })
  searchRadiusMeters?: number;

  @ApiPropertyOptional({
    example: 'http://localhost:4000/uploads/kyc/550e8400-e29b-41d4-a716-446655440000.jpg',
    format: 'uri',
    description: 'Tùy chọn "Chụp check-in tối nay" để gắn huy hiệu "Vừa xác thực tối nay ✓" trên Discovery/Radar',
  })
  tonightSelfieUrl?: string;
}

export class LiveSessionResponseDto {
  @ApiProperty({ format: 'uuid', example: '22222222-2222-4222-8222-222222222222' })
  sessionId!: string;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ enum: TIME_SLOTS, example: 'now' })
  timeSlot!: string;

  @ApiProperty({ enum: VIBE_CATEGORIES, example: 'craft_beer' })
  vibeCategory!: string;

  @ApiProperty({ enum: BILL_POLICIES, example: 'campuchia' })
  billPolicy!: string;

  @ApiPropertyOptional({ nullable: true, example: 'Đang thèm bia thủ công khu Quận 1!' })
  statusQuote!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Quận 1' })
  districtName!: string | null;

  @ApiProperty({ example: 3000 })
  searchRadiusMeters!: number;

  @ApiProperty({
    type: CoordinatesDto,
    description: 'Tọa độ đã làm mờ (200-400m) để hiển thị công khai trên Radar',
  })
  radarLocation!: CoordinatesDto;

  @ApiProperty({ example: true, description: 'true nếu user có chụp check-in tối nay khi bật Lên Đèn' })
  isVerifiedTonight!: boolean;

  @ApiPropertyOptional({ nullable: true, example: '2026-12-10T12:30:00.000Z' })
  tonightVerifiedAt?: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Vừa xác thực tối nay ✓' })
  liveBadgeLabel?: string | null;

  @ApiProperty({ example: '2026-11-30T22:00:00.000Z' })
  expiresAt!: string;

  @ApiProperty({ example: '2026-11-30T16:00:00.000Z' })
  createdAt!: string;
}

export class LiveSessionInactiveResponseDto {
  @ApiProperty({ example: false })
  isActive!: boolean;
}

// ============================================================================
// 3. VENUES (Quán Nhậu Uy Tín & Điểm Giữa)
// ============================================================================

export class VenueRecommendationDto {
  @ApiProperty({ format: 'uuid', example: '33333333-3333-4333-8333-333333333333' })
  id!: string;

  @ApiProperty({ example: 'Pasteur Street Craft Beer - Lê Thánh Tôn' })
  name!: string;

  @ApiProperty({ example: '144 Pasteur, Bến Nghé, Quận 1, TP.HCM' })
  address!: string;

  @ApiPropertyOptional({ nullable: true, example: 'Quận 1' })
  district!: string | null;

  @ApiProperty({ enum: VIBE_CATEGORIES, example: 'craft_beer' })
  vibeCategory!: string;

  @ApiProperty({ example: 10.7782 })
  lat!: number;

  @ApiProperty({ example: 106.6991 })
  lng!: number;

  @ApiPropertyOptional({ nullable: true, example: 250000 })
  avgPriceVnd!: number | null;

  @ApiProperty({ example: 4.7 })
  rating!: number;

  @ApiProperty({ example: true })
  isPartner!: boolean;

  @ApiPropertyOptional({ nullable: true, example: 'Giảm 10% bill khi check-in qua YÊMATA' })
  partnerPerk!: string | null;

  @ApiProperty({ example: true })
  isOpenNow!: boolean;

  @ApiProperty({ example: 320, description: 'Khoảng cách tới điểm giữa hoặc tâm tìm kiếm (mét)' })
  distanceFromMidpointMeters!: number;

  @ApiProperty({ example: 320, description: 'Alias chuẩn FE cho khoảng cách (mét)' })
  distanceMeters!: number;
}

export class MidpointVenuesResponseDto {
  @ApiProperty({ type: CoordinatesDto })
  midpoint!: CoordinatesDto;

  @ApiProperty({ type: [VenueRecommendationDto] })
  venues!: VenueRecommendationDto[];
}

// ============================================================================
// 4. DISCOVERY & GEO-RADAR
// ============================================================================

export class DiscoveryCandidateDto {
  @ApiProperty({ format: 'uuid' })
  sessionId!: string;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ example: 'Thanh Thảo' })
  displayName!: string;

  @ApiProperty({ example: 25 })
  age!: number;

  @ApiPropertyOptional({ nullable: true, enum: GENDERS, example: 'female' })
  gender!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Marketing Lead' })
  jobTitle!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'https://cdn.yemata.vn/avatars/thao.jpg' })
  avatarUrl!: string | null;

  @ApiProperty({ type: [String] })
  photos!: string[];

  @ApiProperty({ enum: DRINKING_CAPACITIES, example: 'light_taster' })
  drinkingCapacity!: string;

  @ApiProperty({ type: [String], example: ['cocktail', 'wine'] })
  favDrinks!: string[];

  @ApiProperty({ type: [String], example: ['light_snacks'] })
  favFoods!: string[];

  @ApiProperty({ type: [String], example: ['no_pressure', 'storyteller'] })
  styleTags!: string[];

  @ApiProperty({ example: { punctual: 3, fun_vibe: 4 } })
  earnedBadges!: Record<string, number>;

  @ApiProperty({ example: true })
  isKycVerified!: boolean;

  @ApiProperty({ example: true, description: 'true nếu user vừa chụp check-in tối nay khi Lên Đèn' })
  isVerifiedTonight!: boolean;

  @ApiPropertyOptional({ nullable: true, example: '2026-12-10T12:30:00.000Z' })
  tonightVerifiedAt?: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Vừa xác thực tối nay ✓' })
  liveBadgeLabel?: string | null;

  @ApiProperty({ example: 92 })
  trustScore!: number;

  @ApiProperty({ enum: TIME_SLOTS, example: 'now' })
  timeSlot!: string;

  @ApiProperty({ enum: VIBE_CATEGORIES, example: 'cocktail_bar' })
  vibeCategory!: string;

  @ApiProperty({ enum: BILL_POLICIES, example: 'campuchia' })
  billPolicy!: string;

  @ApiPropertyOptional({ nullable: true, example: 'Làm 1-2 ly chill cuối ngày!' })
  statusQuote!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Quận 1' })
  districtName!: string | null;

  @ApiProperty({ example: 10.7795, description: 'Vĩ độ đã làm mờ (200-400m) — an toàn vị trí' })
  radarLat!: number;

  @ApiProperty({ example: 106.7012, description: 'Kinh độ đã làm mờ (200-400m) — an toàn vị trí' })
  radarLng!: number;

  @ApiProperty({ type: CoordinatesDto, description: 'Object tọa độ đã làm mờ cho FE map/card' })
  radarLocation!: CoordinatesDto;

  @ApiProperty({ example: 1.2, description: 'Khoảng cách tương đối (km)' })
  distanceKm!: number;

  @ApiProperty({ example: 1200, description: 'Khoảng cách làm tròn bội số 100m (BR-05.1)' })
  distanceMeters!: number;

  @ApiProperty({ example: '~1.2 km' })
  distanceLabel!: string;

  @ApiProperty({ example: true })
  isSuperInvite!: boolean;

  @ApiProperty({ example: true })
  sentSuperInvite!: boolean;

  @ApiPropertyOptional({ nullable: true, example: 'Mời bạn 1 ly giao lưu nhé!' })
  superInviteNote!: string | null;

  @ApiProperty({ example: 88.45, description: 'Điểm xếp hạng ưu tiên (0-100)' })
  rankingScore!: number;

  @ApiProperty({ example: '2026-11-30T22:00:00.000Z' })
  expiresAt!: string;
}

export class RadarTablePinDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Kèo Ốc Đào Q1 cần thêm 2 bạn vui tính' })
  title!: string;

  @ApiProperty({ example: 'Ốc Đào Nguyễn Trãi' })
  venueName!: string;

  @ApiProperty({ enum: VIBE_CATEGORIES, example: 'seafood_street' })
  vibeCategory!: string;

  @ApiProperty({ enum: BILL_POLICIES, example: 'campuchia' })
  billPolicy!: string;

  @ApiProperty({ example: 2 })
  currentMembers!: number;

  @ApiProperty({ example: 2 })
  maxSlots!: number;

  @ApiProperty({ example: 0 })
  filledSlots!: number;

  @ApiProperty({ example: 2 })
  remainingSlots!: number;

  @ApiPropertyOptional({ nullable: true, example: 250000 })
  estimatedBillVnd!: number | null;

  @ApiProperty({ example: 10.7692 })
  lat!: number;

  @ApiProperty({ example: 106.6912 })
  lng!: number;

  @ApiProperty({ example: 10.7692 })
  radarLat!: number;

  @ApiProperty({ example: 106.6912 })
  radarLng!: number;

  @ApiProperty({ example: 1.4 })
  distanceKm!: number;

  @ApiProperty({ example: 1400 })
  distanceMeters!: number;

  @ApiProperty({ example: '~1.4 km' })
  distanceLabel!: string;
}

export class DiscoveryFeedResponseDto {
  @ApiProperty({ type: CoordinatesDto, description: 'Tâm Radar đã làm mờ của bản thân' })
  myRadarCenter!: CoordinatesDto;

  @ApiProperty({ example: 3000 })
  radiusMeters!: number;

  @ApiProperty({ example: 5 })
  totalCandidates!: number;

  @ApiProperty({ type: [DiscoveryCandidateDto] })
  candidates!: DiscoveryCandidateDto[];

  @ApiProperty({ type: [RadarTablePinDto], description: 'Ghim các Bàn Nhóm đang mở quanh Radar' })
  nearbyGroupTables!: RadarTablePinDto[];
}

// ============================================================================
// 5. SWIPE & MATCH
// ============================================================================

export class CreateSwipeSwaggerDto {
  @ApiProperty({ format: 'uuid', example: '44444444-4444-4444-8444-444444444444' })
  targetId!: string;

  @ApiProperty({ enum: SWIPE_ACTIONS, example: 'like' })
  action!: string;

  @ApiPropertyOptional({
    example: 'Mời bạn 1 ly Craft Beer nhé! 🍻',
    maxLength: 100,
    description: 'Lời nhắn đính kèm khi chọn action = super_invite',
  })
  inviteNote?: string;
}

export class SwipeResponseDto {
  @ApiProperty({ enum: SWIPE_ACTIONS, example: 'like' })
  action!: string;

  @ApiProperty({ example: true, description: 'true nếu cả 2 bên đã thích nhau -> Match thành công' })
  isMatch!: boolean;

  @ApiPropertyOptional({ nullable: true, format: 'uuid', example: '55555555-5555-4555-8555-555555555555' })
  matchId!: string | null;

  @ApiPropertyOptional({ type: CoordinatesDto })
  midpoint?: CoordinatesDto;

  @ApiProperty({
    type: [VenueRecommendationDto],
    description: 'Top 3 quán điểm giữa (PostGIS ST_Centroid) khi isMatch = true',
  })
  midpointVenues!: VenueRecommendationDto[];
}

export class RewindTargetDto {
  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ example: 'Minh Anh' })
  displayName!: string;

  @ApiPropertyOptional({ nullable: true })
  avatarUrl!: string | null;

  @ApiProperty({ example: 88 })
  trustScore!: number;

  @ApiProperty({ example: true })
  isKycVerified!: boolean;
}

export class RewindResponseDto {
  @ApiProperty({ example: true })
  rewound!: boolean;

  @ApiPropertyOptional({ type: RewindTargetDto, nullable: true })
  target!: RewindTargetDto | null;
}

// ============================================================================
// 6. GROUP TABLES (Ghép Bàn Nhóm)
// ============================================================================

export class CreateGroupTableSwaggerDto {
  @ApiProperty({ example: 'Kèo Ốc Đào Q1 cần thêm 2 bạn vui tính', minLength: 5, maxLength: 140 })
  title!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  venueId?: string;

  @ApiProperty({ example: 'Ốc Đào Nguyễn Trãi', minLength: 2, maxLength: 150 })
  venueNameCustom!: string;

  @ApiPropertyOptional({ example: '212B Nguyễn Trãi, Quận 1, TP.HCM', maxLength: 300 })
  venueAddress?: string;

  @ApiPropertyOptional({ example: 'Bàn 12 - Ngoài trời', maxLength: 30 })
  tableNumber?: string;

  @ApiPropertyOptional({ enum: VIBE_CATEGORIES, default: 'seafood_street', example: 'seafood_street' })
  vibeCategory?: string;

  @ApiPropertyOptional({ enum: BILL_POLICIES, default: 'campuchia', example: 'campuchia' })
  billPolicy?: string;

  @ApiProperty({ example: 10.7692, minimum: -90, maximum: 90 })
  lat!: number;

  @ApiProperty({ example: 106.6912, minimum: -180, maximum: 180 })
  lng!: number;

  @ApiPropertyOptional({ example: 2, minimum: 1, maximum: 10, default: 2 })
  currentMembers?: number;

  @ApiProperty({ example: 3, minimum: 1, maximum: 6, description: 'Tổng sức chứa gồm chủ bàn' })
  maxSlots!: number;

  @ApiPropertyOptional({ example: '2026-12-22T12:00:00.000Z', description: 'Giờ hẹn ISO' })
  meetAt?: string;

  @ApiPropertyOptional({ example: 250000, minimum: 20000, maximum: 50000000 })
  estimatedBillVnd?: number;

  @ApiPropertyOptional({ example: 'Nhóm văn phòng nhẹ nhàng, nói chuyện vui vẻ.', maxLength: 400 })
  description?: string;
}

export class CreateTableRequestSwaggerDto {
  @ApiPropertyOptional({ example: 'Mình đang ở gần Q1, cho mình xin 1 slot nhé!', maxLength: 140 })
  note?: string;
}

export class DecideTableRequestSwaggerDto {
  @ApiProperty({ enum: ['approved', 'rejected'], example: 'approved' })
  status!: 'approved' | 'rejected';
}

export class GroupTableHostDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Hoàng Nam' })
  displayName!: string;

  @ApiPropertyOptional({ nullable: true })
  avatarUrl!: string | null;

  @ApiProperty({ example: 94 })
  trustScore!: number;

  @ApiProperty({ example: true })
  isKycVerified!: boolean;
}

export class GroupTableListItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: GroupTableHostDto })
  host!: GroupTableHostDto;

  @ApiProperty({ example: 'Kèo Ốc Đào Q1 cần thêm 2 bạn vui tính' })
  title!: string;

  @ApiProperty({ example: 'Ốc Đào Nguyễn Trãi' })
  venueName!: string;

  @ApiProperty({ enum: VIBE_CATEGORIES, example: 'seafood_street' })
  vibeCategory!: string;

  @ApiProperty({ enum: BILL_POLICIES, example: 'campuchia' })
  billPolicy!: string;

  @ApiProperty({ example: 2 })
  currentMembers!: number;

  @ApiProperty({ example: 3 })
  maxSlots!: number;

  @ApiProperty({ example: 1 })
  filledSlots!: number;

  @ApiProperty({ example: 2 })
  remainingSlots!: number;

  @ApiPropertyOptional({ nullable: true, example: 250000 })
  estimatedBillVnd!: number | null;

  @ApiPropertyOptional({ nullable: true })
  description!: string | null;

  @ApiProperty({ enum: ['open', 'full', 'closed'], example: 'open' })
  status!: string;

  @ApiProperty({ example: 10.7701 })
  lat!: number;

  @ApiProperty({ example: 106.6921 })
  lng!: number;

  @ApiProperty({ example: 10.7701 })
  radarLat!: number;

  @ApiProperty({ example: 106.6921 })
  radarLng!: number;

  @ApiProperty({ example: 1100 })
  distanceMeters!: number;

  @ApiProperty({ example: 1.1 })
  distanceKm!: number;

  @ApiProperty({ example: '~1.1 km' })
  distanceLabel!: string;

  @ApiProperty({ example: '2026-11-30T20:00:00.000Z' })
  expiresAt!: string;

  @ApiProperty({ example: '2026-11-30T16:00:00.000Z' })
  createdAt!: string;

  @ApiPropertyOptional({ nullable: true, example: '2026-12-22T12:00:00.000Z' })
  meetAt!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Quận 1' })
  districtName!: string | null;

  @ApiProperty({ example: false })
  isHost!: boolean;

  @ApiPropertyOptional({
    nullable: true,
    enum: ['pending', 'approved', 'rejected'],
  })
  myRequestStatus!: 'pending' | 'approved' | 'rejected' | null;
}

export class GroupTableMemberDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Minh Đức' })
  displayName!: string;

  @ApiPropertyOptional({ nullable: true })
  avatarUrl!: string | null;

  @ApiProperty({ example: true })
  isKycVerified!: boolean;
}

export class GroupTableDetailDto extends GroupTableListItemDto {
  @ApiProperty({ type: [GroupTableMemberDto] })
  members!: GroupTableMemberDto[];

  @ApiPropertyOptional({
    nullable: true,
    description: 'Địa chỉ quán chỉ trả khi là chủ bàn hoặc đã được duyệt',
  })
  venueAddress!: string | null;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Số bàn chỉ trả khi là chủ bàn hoặc đã được duyệt',
  })
  tableNumber!: string | null;
}

export class CreateGroupTableResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Kèo Ốc Đào Q1 cần thêm 2 bạn vui tính' })
  title!: string;

  @ApiProperty({ example: 'Ốc Đào Nguyễn Trãi' })
  venueName!: string;

  @ApiProperty({ enum: ['open', 'full', 'closed'], example: 'open' })
  status!: string;

  @ApiProperty({ example: 3 })
  maxSlots!: number;

  @ApiProperty({ example: 0 })
  filledSlots!: number;

  @ApiProperty({ example: 3 })
  remainingSlots!: number;

  @ApiProperty({ example: '2026-11-30T20:00:00.000Z' })
  expiresAt!: string;

  @ApiProperty({ type: CoordinatesDto })
  radarLocation!: CoordinatesDto;
}

export class TableJoinRequestItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  tableId!: string;

  @ApiProperty({ format: 'uuid' })
  applicantId!: string;

  @ApiProperty({ example: 'Minh Tuấn' })
  applicantName!: string;

  @ApiPropertyOptional({ nullable: true })
  applicantAvatar!: string | null;

  @ApiProperty({ example: 90 })
  applicantTrustScore!: number;

  @ApiProperty({ example: true })
  applicantKycVerified!: boolean;

  @ApiPropertyOptional({ nullable: true, example: 'Cho mình xin 1 slot nhé!' })
  note!: string | null;

  @ApiProperty({ enum: ['pending', 'approved', 'rejected'], example: 'pending' })
  status!: string;

  @ApiProperty({ example: '2026-11-30T16:10:00.000Z' })
  createdAt!: string;

  @ApiProperty({ type: GroupTableHostDto })
  requester!: GroupTableHostDto;
}

export class DecideTableRequestResponseDto {
  @ApiProperty({ format: 'uuid' })
  requestId!: string;

  @ApiProperty({ format: 'uuid' })
  tableId!: string;

  @ApiProperty({ enum: ['approved', 'rejected'], example: 'approved' })
  status!: string;

  @ApiPropertyOptional({ example: 'Bàn 12 - Ngoài trời', nullable: true })
  exactTableNumber?: string | null;

  @ApiPropertyOptional({ example: '212B Nguyễn Trãi, Quận 1, TP.HCM', nullable: true })
  exactVenueAddress?: string | null;
}

// ============================================================================
// 7. MATCHES, CHAT & VIETQR BILL SPLIT
// ============================================================================

export class ConfirmVenueSwaggerDto {
  @ApiProperty({ format: 'uuid', example: '33333333-3333-4333-8333-333333333333' })
  venueId!: string;

  @ApiProperty({
    example: '2026-11-30T19:30:00.000Z',
    format: 'date-time',
    description: 'Thời gian hẹn gặp (ISO 8601 UTC)',
  })
  scheduledTime!: string;
}

export class SendMessageSwaggerDto {
  @ApiPropertyOptional({ enum: ['match', 'table'], default: 'match', example: 'match' })
  roomType?: 'match' | 'table';

  @ApiPropertyOptional({ enum: MESSAGE_TYPES, default: 'text', example: 'text' })
  msgType?: string;

  @ApiProperty({ example: 'Tầm 19h30 mình có mặt ở Pasteur Street nhé!', minLength: 1, maxLength: 1000 })
  content!: string;

  @ApiPropertyOptional({
    example: { replyTo: null },
    description: 'Metadata bổ sung (ảnh blurredByDefault, đề xuất quán, ...)',
  })
  metadata?: Record<string, unknown>;
}

export class CustomBillShareDto {
  @ApiProperty({ example: 'Tuấn (không uống bia)', minLength: 1, maxLength: 60 })
  label!: string;

  @ApiProperty({ example: 150000, minimum: 0 })
  amountVnd!: number;
}

export class BillSplitSwaggerDto {
  @ApiPropertyOptional({ enum: ['match', 'table'], default: 'match', example: 'match' })
  roomType?: 'match' | 'table';

  @ApiProperty({ example: 855000, minimum: 1000, maximum: 500000000 })
  totalAmountVnd!: number;

  @ApiProperty({ example: 4, minimum: 2, maximum: 20 })
  participantCount!: number;

  @ApiPropertyOptional({ type: [CustomBillShareDto] })
  customSharesVnd?: CustomBillShareDto[];

  @ApiProperty({ example: 'VCB', minLength: 2, maxLength: 20, description: 'Mã ngân hàng VietQR (VCB, TCB, MB, ACB, ...)' })
  bankId!: string;

  @ApiProperty({ example: '0071001234567', pattern: '^[0-9A-Za-z]{4,30}$' })
  accountNumber!: string;

  @ApiProperty({ example: 'NGUYEN MINH TUAN', minLength: 2, maxLength: 100 })
  accountName!: string;

  @ApiPropertyOptional({ example: 'Chia bill Yemata', maxLength: 50, default: 'Chia bill Yemata' })
  description?: string;
}

export class MatchListItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'confirmed' })
  meetupStatus!: string;

  @ApiPropertyOptional({ nullable: true, example: '2026-11-30T19:30:00.000Z' })
  scheduledTime!: string | null;

  @ApiProperty({ example: true })
  confirmedByA!: boolean;

  @ApiProperty({ example: true })
  confirmedByB!: boolean;

  @ApiProperty({ example: true, description: 'Người gọi API đã xác nhận quán' })
  myConfirmed!: boolean;

  @ApiProperty({ example: false, description: 'Đối phương đã xác nhận quán' })
  partnerConfirmed!: boolean;

  @ApiProperty({ example: '2026-11-30T16:00:00.000Z' })
  createdAt!: string;

  @ApiProperty({ example: 2, description: 'Số tin nhắn chưa đọc từ đối phương' })
  unreadCount!: number;

  @ApiPropertyOptional({
    nullable: true,
    example: {
      id: '99887766-5544-3322-1100-aabbccddeeff',
      msgType: 'text',
      content: 'Mình tới quán rồi nè!',
      senderId: '44444444-4444-4444-8444-444444444444',
      createdAt: '2026-11-30T16:15:00.000Z',
    },
  })
  lastMessage!: {
    id: string;
    msgType: string | null;
    content: string | null;
    senderId: string | null;
    createdAt: string | null;
  } | null;

  @ApiProperty({ type: GroupTableHostDto })
  partner!: GroupTableHostDto;

  @ApiPropertyOptional({
    nullable: true,
    example: {
      id: '33333333-3333-4333-8333-333333333333',
      name: 'Pasteur Street Craft Beer',
      address: '144 Pasteur, Quận 1',
      vibeCategory: 'craft_beer',
    },
  })
  venue!: {
    id: string;
    name: string | null;
    address: string | null;
    vibeCategory: string | null;
  } | null;
}

export class ChatMessageResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  senderId!: string;

  @ApiProperty({ example: 'Minh Tuấn' })
  senderName!: string;

  @ApiPropertyOptional({ nullable: true })
  senderAvatar!: string | null;

  @ApiProperty({ enum: MESSAGE_TYPES, example: 'text' })
  msgType!: string;

  @ApiProperty({ example: 'Tầm 19h30 mình tới nhé!' })
  content!: string;

  @ApiProperty({ example: {} })
  metadata!: Record<string, unknown>;

  @ApiProperty({ example: '2026-11-30T16:15:00.000Z' })
  createdAt!: string;
}

export class ChatHistoryResponseDto {
  @ApiProperty({ format: 'uuid' })
  roomId!: string;

  @ApiProperty({ enum: ['match', 'table'], example: 'match' })
  roomType!: 'match' | 'table';

  @ApiProperty({
    type: [String],
    example: ['Mình đang ra tới rồi 🛵', 'Tới quán rồi, bạn ngồi đâu?', 'Đợi mình 10 phút nhé!'],
  })
  quickReplies!: string[];

  @ApiProperty({ type: [ChatMessageResponseDto] })
  messages!: ChatMessageResponseDto[];
}

export class ConfirmVenueResponseDto {
  @ApiProperty({ format: 'uuid' })
  matchId!: string;

  @ApiProperty({ enum: ['proposed', 'confirmed'], example: 'confirmed' })
  meetupStatus!: string;

  @ApiProperty({ example: true })
  bothConfirmed!: boolean;

  @ApiProperty({
    example: {
      id: '33333333-3333-4333-8333-333333333333',
      name: 'Pasteur Street Craft Beer',
      address: '144 Pasteur, Quận 1',
    },
  })
  venue!: { id: string; name: string; address: string };

  @ApiProperty({ example: '2026-11-30T19:30:00.000Z' })
  scheduledTime!: string;

  @ApiProperty({ type: ChatMessageResponseDto })
  message!: ChatMessageResponseDto;

  @ApiProperty({
    example: 'Đã uống rượu bia — Không lái xe! Hãy gọi xe công nghệ hoặc nhờ người thân đưa về.',
  })
  legalWarning!: string;
}

export class BillSplitResponseDto {
  @ApiProperty({ example: 855000 })
  totalAmountVnd!: number;

  @ApiProperty({ example: 4 })
  participantCount!: number;

  @ApiProperty({ example: 214000, description: 'Số tiền mỗi người sau khi làm tròn lên 1.000đ' })
  perPersonVnd!: number;

  @ApiProperty({
    example: 'https://img.vietqr.io/image/VCB-0071001234567-compact2.png?amount=214000&addInfo=Chia%20bill%20Yemata&accountName=NGUYEN%20MINH%20TUAN',
  })
  vietQrUrl!: string;

  @ApiProperty({ type: ChatMessageResponseDto })
  message!: ChatMessageResponseDto;
}

// ============================================================================
// 8. SAFETY, CHECK-IN, RIDE LINKS, REVIEW & REPORT
// ============================================================================

export class CreateSafetyLinkSwaggerDto {
  @ApiPropertyOptional({ format: 'uuid' })
  matchId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  tableId?: string;

  @ApiPropertyOptional({ example: 'Pasteur Street Craft Beer', minLength: 2, maxLength: 150 })
  venueName?: string;

  @ApiPropertyOptional({ example: '144 Pasteur, Quận 1, TP.HCM', maxLength: 300 })
  venueAddress?: string;

  @ApiPropertyOptional({ default: false, example: true, description: 'Đánh dấu check-in ngay lập tức' })
  checkInNow?: boolean;
}

export class RideHailingLinksDto {
  @ApiProperty({ example: 'grab://open?screenType=BOOKING' })
  grab!: string;

  @ApiProperty({ example: 'xanhsm://booking' })
  xanhSm!: string;

  @ApiProperty({ example: 'xanhsm://booking' })
  xanhsm!: string;

  @ApiProperty({ example: 'beapp://booking' })
  be!: string;

  @ApiPropertyOptional({ example: 'Đã uống rượu, bia — Không lái xe.' })
  warningMessage?: string;

  @ApiPropertyOptional({ example: 'Đã uống rượu, bia — Không lái xe.' })
  legalWarning?: string;
}

export class SafetyShareLinkResponseDto {
  @ApiProperty({ format: 'uuid' })
  checkinId!: string;

  @ApiProperty({ example: 'aBcDeF123456...' })
  shareToken!: string;

  @ApiProperty({ example: 'http://localhost:3000/s/aBcDeF123456...' })
  shareUrl!: string;

  @ApiProperty({ example: '2026-12-01T04:00:00.000Z' })
  expiresAt!: string;

  @ApiProperty({ type: RideHailingLinksDto })
  rideHailingLinks!: RideHailingLinksDto;

  @ApiProperty({
    example: 'Đã uống rượu bia — Không lái xe! Hãy gọi xe công nghệ hoặc nhờ người thân đưa về.',
  })
  legalWarning!: string;
}

export class PublicSafetyShareResponseDto {
  @ApiProperty({ example: 'Minh Tuấn' })
  ownerName!: string;

  @ApiProperty({ example: 'Pasteur Street Craft Beer' })
  venueName!: string;

  @ApiPropertyOptional({ nullable: true, example: '144 Pasteur, Quận 1, TP.HCM' })
  venueAddress!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Quận 1' })
  venueDistrict!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'hotpot_spirits' })
  vibeCategory!: string | null;

  @ApiPropertyOptional({ nullable: true, example: '2026-11-30T19:30:00.000Z' })
  scheduledTime!: string | null;

  @ApiProperty({
    example: {
      type: 'match',
      partnerName: 'Thanh Thảo',
      partnerAvatar: null,
      partnerKycVerified: true,
      partnerTrustScore: 95,
    },
  })
  companion!: Record<string, unknown>;

  @ApiPropertyOptional({ nullable: true, example: 'Thanh Thảo' })
  companionName!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'https://cdn.yemata.vn/avatars/thao.jpg' })
  companionAvatarUrl!: string | null;

  @ApiProperty({ example: true })
  companionKycVerified!: boolean;

  @ApiPropertyOptional({ nullable: true, example: 95 })
  companionTrustScore!: number | null;

  @ApiProperty({ example: true, description: 'true nếu người tạo link đã bấm check-in an toàn' })
  checkedIn!: boolean;

  @ApiPropertyOptional({ nullable: true, example: '2026-11-30T19:35:00.000Z' })
  checkedInAt!: string | null;

  @ApiPropertyOptional({ nullable: true, example: '2026-11-30T19:35:00.000Z' })
  checkInAt!: string | null;

  @ApiProperty({ enum: ['active', 'checked_in'], example: 'checked_in' })
  status!: 'active' | 'checked_in';

  @ApiProperty({ example: '2026-12-01T04:00:00.000Z' })
  expiresAt!: string;

  @ApiProperty({
    example: 'Đã uống rượu bia — Không lái xe! Hãy gọi xe công nghệ hoặc nhờ người thân đưa về.',
  })
  legalWarning!: string;
}

export class CreateReviewSwaggerDto {
  @ApiProperty({ example: true, description: 'Hai bạn có thực sự gặp nhau không?' })
  didMeet!: boolean;

  @ApiPropertyOptional({
    enum: POSITIVE_BADGES,
    isArray: true,
    maxItems: 3,
    default: [],
    example: ['punctual', 'fair_split', 'no_pressure'],
  })
  positiveBadges?: string[];

  @ApiPropertyOptional({
    enum: NEGATIVE_FLAGS,
    description: 'Cờ vi phạm an toàn nếu có (không ép uống / bom kèo / chim mồi / quấy rối)',
  })
  negativeFlag?: string;
}

export class CreateReviewResponseDto {
  @ApiProperty({ example: true })
  reviewed!: boolean;

  @ApiProperty({ format: 'uuid' })
  matchId!: string;

  @ApiPropertyOptional({
    nullable: true,
    example: { previousScore: 90, newScore: 93, delta: 3 },
  })
  trustUpdate!: { previousScore: number; newScore: number; delta: number } | null;

  @ApiProperty({ example: false })
  permanentlyBanned!: boolean;

  @ApiProperty({ example: 'Cảm ơn bạn đã đóng góp đánh giá văn minh cho cộng đồng YÊMATA!' })
  message!: string;
}

export class CreateReportSwaggerDto {
  @ApiProperty({ format: 'uuid', example: '66666666-6666-4666-8666-666666666666' })
  reportedUserId!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  matchId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  venueId?: string;

  @ApiProperty({ enum: REPORT_REASONS, example: 'forced_drinking' })
  reason!: string;

  @ApiPropertyOptional({ example: 'Liên tục ép uống dù mình đã từ chối.', maxLength: 500 })
  details?: string;

  @ApiPropertyOptional({ default: true, example: true, description: 'Chặn người này ngay lập tức' })
  blockUser?: boolean;
}

export class CreateReportResponseDto {
  @ApiProperty({ example: true })
  reported!: boolean;

  @ApiProperty({ example: true })
  blocked!: boolean;

  @ApiProperty({ example: false })
  permanentlyBanned!: boolean;

  @ApiProperty({ example: false })
  venueBlacklisted!: boolean;

  @ApiProperty({
    example:
      'Báo cáo của bạn đã được ghi nhận và bảo vệ an toàn ngay lập tức. Cảm ơn bạn đã giúp cộng đồng YÊMATA văn minh hơn!',
  })
  message!: string;
}

export class CreateBlockSwaggerDto {
  @ApiProperty({ format: 'uuid', example: '66666666-6666-4666-8666-666666666666' })
  blockedUserId!: string;
}

export class CreateBlockResponseDto {
  @ApiProperty({ example: true })
  blocked!: boolean;

  @ApiProperty({ format: 'uuid' })
  blockedUserId!: string;

  @ApiProperty({ example: 'Đã chặn người này. Hai bạn sẽ không thể nhắn tin cho nhau.' })
  message!: string;
}

export class BlockedUserItemDto {
  @ApiProperty({ format: 'uuid' })
  blockedUserId!: string;

  @ApiProperty({ example: 'Minh Đức' })
  displayName!: string;

  @ApiPropertyOptional({ nullable: true, example: 'https://cdn.yemata.vn/avatars/1.jpg' })
  avatarUrl!: string | null;
}

export class UnblockResponseDto {
  @ApiProperty({ example: true })
  unblocked!: boolean;

  @ApiProperty({ format: 'uuid' })
  blockedUserId!: string;

  @ApiProperty({ example: 'Đã bỏ chặn người này.' })
  message!: string;
}

// ============================================================================
// 9. MEDIA UPLOAD, UNREAD CHAT & INCOMING INVITES
// ============================================================================

export class MediaUploadSwaggerDto {
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'File ảnh JPG / PNG / WebP (tối đa 5 MB)',
  })
  file!: unknown;
}

export class MediaUploadResponseDto {
  @ApiProperty({
    example: 'http://localhost:4000/uploads/kyc/550e8400-e29b-41d4-a716-446655440000.jpg',
  })
  url!: string;

  @ApiProperty({ example: '/uploads/kyc/550e8400-e29b-41d4-a716-446655440000.jpg' })
  path!: string;

  @ApiProperty({ enum: ['kyc', 'avatars', 'chat'], example: 'kyc' })
  purpose!: 'kyc' | 'avatars' | 'chat';

  @ApiProperty({ example: 'image/jpeg' })
  mimeType!: string;

  @ApiProperty({ example: 245120 })
  sizeBytes!: number;

  @ApiProperty({ enum: ['local', 'supabase'], example: 'local' })
  storageProvider!: 'local' | 'supabase';
}

export class MarkConversationReadResponseDto {
  @ApiProperty({ format: 'uuid' })
  roomId!: string;

  @ApiProperty({ enum: ['match', 'table'], example: 'match' })
  roomType!: 'match' | 'table';

  @ApiProperty({ example: '2026-12-04T10:15:00.000Z' })
  lastReadAt!: string;
}

export class UnreadRoomItemDto {
  @ApiProperty({ format: 'uuid' })
  roomId!: string;

  @ApiProperty({ enum: ['match', 'table'], example: 'match' })
  roomType!: 'match' | 'table';

  @ApiProperty({ example: 3 })
  unreadCount!: number;

  @ApiPropertyOptional({ nullable: true, example: '2026-12-04T10:10:00.000Z' })
  lastMessageAt!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Tầm 19h30 mình tới nhé!' })
  lastMessagePreview!: string | null;
}

export class UnreadSummaryResponseDto {
  @ApiProperty({ example: 3, description: 'Tổng số tin nhắn chưa đọc trên toàn bộ phòng Match & Table' })
  totalUnread!: number;

  @ApiProperty({ type: [UnreadRoomItemDto] })
  rooms!: UnreadRoomItemDto[];
}

export class ConversationInboxItemDto {
  @ApiProperty({ format: 'uuid' })
  roomId!: string;

  @ApiProperty({ enum: ['match', 'table'], example: 'match' })
  roomType!: 'match' | 'table';

  @ApiProperty({ example: 'Minh Đức' })
  title!: string;

  @ApiPropertyOptional({ nullable: true })
  avatarUrl!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'hotpot_spirits' })
  vibeCategory!: string | null;

  @ApiProperty({ example: 1 })
  unreadCount!: number;

  @ApiPropertyOptional({ nullable: true, example: '2026-12-04T10:10:00.000Z' })
  lastMessageAt!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Hẹn lúc 7 giờ nhé!' })
  lastMessagePreview!: string | null;
}

export class ConversationInboxResponseDto {
  @ApiProperty({ type: [ConversationInboxItemDto] })
  conversations!: ConversationInboxItemDto[];
}

export class IncomingInviteItemDto {
  @ApiProperty({ format: 'uuid' })
  swipeId!: string;

  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ example: 'Minh Anh' })
  displayName!: string;

  @ApiProperty({ example: 25 })
  age!: number;

  @ApiPropertyOptional({ nullable: true })
  avatarUrl!: string | null;

  @ApiProperty({ example: true })
  isKycVerified!: boolean;

  @ApiProperty({ example: 100 })
  trustScore!: number;

  @ApiProperty({ enum: DRINKING_CAPACITIES, example: 'moderate' })
  drinkingCapacity!: string;

  @ApiProperty({ enum: ['like', 'super_invite'], example: 'super_invite' })
  action!: string;

  @ApiPropertyOptional({ nullable: true, example: 'Qua Pasteur làm 2 ly Craft Beer nha!' })
  inviteNote!: string | null;

  @ApiPropertyOptional({ enum: VIBE_CATEGORIES, nullable: true, example: 'craft_beer' })
  vibeCategory!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'Quận 1' })
  districtName!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 10.7795 })
  radarLat!: number | null;

  @ApiPropertyOptional({ nullable: true, example: 106.7012 })
  radarLng!: number | null;

  @ApiPropertyOptional({ nullable: true, example: 0.6 })
  distanceKm!: number | null;

  @ApiPropertyOptional({ nullable: true, example: 600 })
  distanceMeters!: number | null;

  @ApiPropertyOptional({ nullable: true, example: 'Cách ~0.6 km' })
  distanceLabel!: string | null;

  @ApiProperty({ example: '2026-12-04T10:05:00.000Z' })
  createdAt!: string;
}

export class IncomingInvitesResponseDto {
  @ApiProperty({ example: 2 })
  totalCount!: number;

  @ApiProperty({ type: [IncomingInviteItemDto] })
  invites!: IncomingInviteItemDto[];
}
