import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ApiValidationIssueDto {
  @ApiProperty({ example: 'phone', description: 'Tên field bị lỗi validation' })
  path!: string;

  @ApiPropertyOptional({ example: 'invalid_string' })
  code?: string;

  @ApiProperty({ example: 'Số điện thoại Việt Nam không hợp lệ' })
  message!: string;
}

export class ApiErrorResponseDto {
  @ApiProperty({ example: 400, description: 'HTTP status code' })
  statusCode!: number;

  @ApiProperty({
    example: 'VALIDATION_FAILED',
    description: 'Mã lỗi nghiệp vụ chuẩn YÊMATA (dùng cho Frontend i18n/handling)',
  })
  code!: string;

  @ApiProperty({ example: 'Bad Request' })
  error!: string;

  @ApiProperty({ example: 'Dữ liệu đầu vào không hợp lệ (phone: Số điện thoại Việt Nam không hợp lệ)' })
  message!: string;

  @ApiPropertyOptional({ example: 'Validation failed at body (1 issue(s))' })
  detail?: string;

  @ApiPropertyOptional({ type: [ApiValidationIssueDto] })
  errors?: ApiValidationIssueDto[];

  @ApiPropertyOptional({ example: 'req-1a' })
  requestId?: string;

  @ApiProperty({ example: '2026-11-30T16:40:00.000Z' })
  timestamp!: string;

  @ApiProperty({ example: '/api/auth/otp/request' })
  path!: string;
}

export class CoordinatesDto {
  @ApiProperty({ example: 10.7769, description: 'Vĩ độ (Latitude)' })
  lat!: number;

  @ApiProperty({ example: 106.7009, description: 'Kinh độ (Longitude)' })
  lng!: number;
}

export class LegalWarningsDto {
  @ApiProperty({
    example: 'Người dưới 18 tuổi không được sử dụng đồ uống có cồn. YÊMATA chỉ dành cho người từ đủ 18 tuổi trở lên.',
  })
  UNDER_18!: string;

  @ApiProperty({
    example: 'Đã uống rượu bia — Không lái xe! Hãy gọi xe công nghệ hoặc nhờ người thân đưa về.',
  })
  DONT_DRINK_AND_DRIVE!: string;
}

export class AuthUserSummaryDto {
  @ApiProperty({ format: 'uuid', example: '11111111-1111-4111-8111-111111111111' })
  id!: string;

  @ApiPropertyOptional({ nullable: true, example: '+84909123456' })
  phone!: string | null;

  @ApiPropertyOptional({ nullable: true, example: 'tuan@yemata.vn' })
  email!: string | null;

  @ApiProperty({ example: 'Minh Tuấn' })
  displayName!: string;

  @ApiProperty({ example: true })
  isKycVerified!: boolean;

  @ApiPropertyOptional({ nullable: true, example: '2026-12-10T03:00:00.000Z' })
  kycVerifiedAt?: string | null;

  @ApiPropertyOptional({
    example: false,
    description: 'true khi phát hiện rủi ro (đổi avatar, thiết bị mới, >14 ngày, Trust < 80, bị báo cáo)',
  })
  kycReverifyRequired?: boolean;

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

  @ApiPropertyOptional({ example: false })
  requiresFaceKyc?: boolean;

  @ApiProperty({ example: 95 })
  trustScore!: number;

  @ApiProperty({ enum: ['active', 'shadowbanned', 'banned'], example: 'active' })
  accountStatus!: string;

  @ApiProperty({ enum: ['free', 'plus'], example: 'free' })
  subscriptionTier!: string;

  @ApiProperty({ example: true })
  isAdultVerified!: boolean;

  @ApiPropertyOptional({
    example: true,
    description: 'true khi đã hoàn tất Hồ sơ Thần Cồn (tên hiển thị, ngày sinh 18+, đồ uống & style)',
  })
  isProfileCompleted?: boolean;

  @ApiPropertyOptional({
    example: false,
    description: 'true nếu còn thiếu thông tin Hồ sơ Thần Cồn -> Frontend cần mở bước hoàn thiện hồ sơ',
  })
  requiresProfileSetup?: boolean;
}

export class LivenessResponseDto {
  @ApiProperty({ example: 'ok', description: 'Trạng thái tiến trình API' })
  status!: string;

  @ApiProperty({ example: 'yemata-api' })
  service!: string;

  @ApiProperty({ example: 'fastify' })
  adapter!: string;

  @ApiProperty({ example: '2026-11-30T16:40:00.000Z' })
  timestamp!: string;
}

export class ReadinessDependenciesDto {
  @ApiProperty({ enum: ['up', 'down'], example: 'up', description: 'Trạng thái PostgreSQL + PostGIS' })
  postgresPostgis!: 'up' | 'down';

  @ApiProperty({ enum: ['up', 'down'], example: 'up', description: 'Trạng thái Redis (GEO + BullMQ + Cache)' })
  redis!: 'up' | 'down';
}

export class ReadinessResponseDto {
  @ApiProperty({ enum: ['ready', 'degraded'], example: 'ready' })
  status!: 'ready' | 'degraded';

  @ApiProperty({ example: 'yemata-api' })
  service!: string;

  @ApiProperty({ example: 'fastify' })
  adapter!: string;

  @ApiProperty({ type: ReadinessDependenciesDto })
  dependencies!: ReadinessDependenciesDto;

  @ApiProperty({ type: LegalWarningsDto })
  legalWarnings!: LegalWarningsDto;

  @ApiProperty({ example: '2026-11-30T16:40:00.000Z' })
  timestamp!: string;
}
