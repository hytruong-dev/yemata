import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { GENDERS } from '@yemata/shared';
import { AuthUserSummaryDto } from './common-swagger.dto';

export class OtpRequestSwaggerDto {
  @ApiProperty({
    example: '0909123456',
    description: 'Số điện thoại Việt Nam (đầu số 03, 05, 07, 08, 09 hoặc +84)',
    pattern: '^(\\+84|0)[35789]\\d{8}$',
  })
  phone!: string;
}

export class OtpRequestResponseDto {
  @ApiProperty({ example: 'Mã OTP đã được gửi tới số điện thoại của bạn.' })
  message!: string;

  @ApiProperty({ example: 300, description: 'Thời gian hiệu lực OTP (giây)' })
  expiresInSeconds!: number;

  @ApiPropertyOptional({
    example: '482910',
    description: 'Chỉ trả về ở môi trường development để Frontend/Swagger test nhanh',
  })
  devOtp?: string;
}

export class OtpVerifySwaggerDto {
  @ApiProperty({ example: '0909123456' })
  phone!: string;

  @ApiProperty({ example: '482910', minLength: 6, maxLength: 6, description: 'Mã OTP gồm 6 chữ số' })
  code!: string;
}

export class GoogleAuthSwaggerDto {
  @ApiProperty({ example: 'eyJhbGciOiJSUzI1NiIsImtpZCI6IjEifQ...', minLength: 10 })
  idToken!: string;

  @ApiPropertyOptional({ example: 'tuan@gmail.com', format: 'email' })
  email?: string;

  @ApiPropertyOptional({ example: 'Minh Tuấn', minLength: 2, maxLength: 80 })
  displayName?: string;
}

export class RefreshTokenSwaggerDto {
  @ApiProperty({
    example: 'v8xK2p...base64url-refresh-token',
    minLength: 20,
    description: 'Refresh Token nhận được khi đăng nhập / verify OTP',
  })
  refreshToken!: string;
}

export class LogoutSwaggerDto {
  @ApiPropertyOptional({
    example: 'v8xK2p...base64url-refresh-token',
    description: 'Refresh Token cần thu hồi (tùy chọn, nếu không truyền sẽ đọc từ HttpOnly Cookie refresh_token)',
  })
  refreshToken?: string;
}

export class VerifyAgeKycSwaggerDto {
  @ApiProperty({
    example: '1997-05-15',
    pattern: '^\\d{4}-\\d{2}-\\d{2}$',
    description: 'Ngày sinh YYYY-MM-DD. Bắt buộc đủ 18 tuổi (FR-01).',
  })
  birthDate!: string;

  @ApiPropertyOptional({ example: 'Minh Tuấn', minLength: 2, maxLength: 80 })
  displayName?: string;

  @ApiPropertyOptional({ enum: GENDERS, example: 'male' })
  gender?: string;

  @ApiPropertyOptional({
    default: true,
    example: true,
    description: 'Bắt buộc true theo Nghị định 13/2023/NĐ-CP để sử dụng Radar/vị trí',
  })
  gpsConsent?: boolean;

  @ApiPropertyOptional({
    default: true,
    example: true,
    description: 'Đồng ý xác thực Selfie KYC',
  })
  kycConsent?: boolean;

  @ApiPropertyOptional({ example: 'thumbs_up', maxLength: 50 })
  kycGesture?: string;

  @ApiPropertyOptional({ example: 'https://cdn.yemata.vn/kyc/selfie-123.jpg', format: 'uri' })
  kycSelfieUrl?: string;
}

export class AuthTokensResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken!: string;

  @ApiProperty({ example: 'v8xK2p...base64url-refresh-token' })
  refreshToken!: string;

  @ApiProperty({ example: true })
  isNewUser!: boolean;

  @ApiProperty({
    example: true,
    description: 'true nếu user chưa xác nhận đủ 18 tuổi -> Frontend cần điều hướng sang màn /kyc',
  })
  requiresAgeVerification!: boolean;

  @ApiProperty({
    example: true,
    description:
      'true nếu user chưa quét khuôn mặt xác thực người thật hoặc cần quét lại theo rủi ro',
  })
  requiresFaceKyc!: boolean;

  @ApiPropertyOptional({ example: false })
  kycReverifyRequired?: boolean;

  @ApiPropertyOptional({
    nullable: true,
    enum: ['avatar_changed', 'new_device', 'inactivity_14d', 'low_trust_score', 'reported_suspicious'],
    example: null,
  })
  kycReverifyReason?: string | null;

  @ApiProperty({
    example: true,
    description: 'true nếu cần hoàn tất 18+ hoặc quét khuôn mặt KYC trước khi dùng tính năng tương tác',
  })
  requiresOnboarding!: boolean;

  @ApiProperty({ type: AuthUserSummaryDto })
  user!: AuthUserSummaryDto;

  @ApiProperty({
    example:
      'Người dưới 18 tuổi không được sử dụng đồ uống có cồn. YÊMATA chỉ dành cho người từ đủ 18 tuổi trở lên.',
  })
  legalWarning!: string;
}

export class RefreshTokensResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken!: string;

  @ApiProperty({ example: 'new-rotated-refresh-token...' })
  refreshToken!: string;

  @ApiProperty({ type: AuthUserSummaryDto })
  user!: AuthUserSummaryDto;
}

export class VerifyAgeKycResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken!: string;

  @ApiProperty({ example: 'v8xK2p...base64url-refresh-token' })
  refreshToken!: string;

  @ApiProperty({ type: AuthUserSummaryDto })
  user!: AuthUserSummaryDto;

  @ApiProperty({ example: true })
  kycVerified!: boolean;

  @ApiProperty({ example: false })
  requiresAgeVerification!: boolean;

  @ApiProperty({ example: false })
  requiresFaceKyc!: boolean;

  @ApiPropertyOptional({ example: false })
  kycReverifyRequired?: boolean;

  @ApiPropertyOptional({ nullable: true, example: null })
  kycReverifyReason?: string | null;

  @ApiProperty({ example: false })
  requiresOnboarding!: boolean;

  @ApiProperty({ example: 15, description: 'Điểm Trust Score cộng thêm sau khi KYC Selfie' })
  trustScoreBonusApplied!: number;
}

export class KycLivenessStepDto {
  @ApiProperty({
    example: 'turn_left_right',
    description: 'Mã bước thử thách (turn_left_right | blink_twice | smile_natural | thumbs_up | hold_glass | peace_sign | wave_hand)',
  })
  code!: string;

  @ApiProperty({ example: 1 })
  order!: number;

  @ApiProperty({ example: 'Đưa khuôn mặt vào khung oval, quay nhẹ sang trái rồi sang phải' })
  instruction!: string;
}

export class KycLivenessSessionResponseDto {
  @ApiProperty({ example: '9xK2pQ7...24-bytes-base64url' })
  sessionId!: string;

  @ApiProperty({ type: [KycLivenessStepDto] })
  steps!: KycLivenessStepDto[];

  @ApiProperty({ enum: ['thumbs_up', 'hold_glass', 'peace_sign', 'wave_hand'], example: 'thumbs_up' })
  gesture!: string;

  @ApiProperty({ example: 'Giơ ngón cái 👍 rõ khuôn mặt trước camera' })
  instruction!: string;

  @ApiProperty({ example: 3, description: 'Số khung hình chuyển động tối thiểu cần thu từ live camera' })
  minFrames!: number;

  @ApiProperty({ example: 0.15, description: 'Ngưỡng điểm chuyển động tối thiểu (0.15 - 1.0) chống ảnh tĩnh' })
  minMotionScore!: number;

  @ApiProperty({ example: 300 })
  expiresInSeconds!: number;

  @ApiProperty({ example: '2026-12-09T10:05:00.000Z' })
  expiresAt!: string;

  @ApiProperty({ example: 15 })
  trustBonus!: number;
}

export class KycLivenessVerifySwaggerDto {
  @ApiProperty({ example: '9xK2pQ7...24-bytes-base64url', description: 'sessionId nhận từ POST /api/auth/kyc-liveness/session' })
  sessionId!: string;

  @ApiProperty({
    example: 'http://localhost:4000/uploads/kyc/550e8400-e29b-41d4-a716-446655440000.jpg',
    format: 'uri',
    description: 'URL ảnh chụp từ live Camera sau khi upload lên POST /api/media/upload?purpose=kyc',
  })
  selfieUrl!: string;

  @ApiProperty({
    type: [String],
    example: ['turn_left_right', 'thumbs_up'],
    description: 'Danh sách mã các bước thử thách đã vượt qua (phải khớp đủ với steps của phiên)',
  })
  completedSteps!: string[];

  @ApiProperty({ example: true, description: 'Bắt buộc true — chụp trực tiếp từ Camera stream' })
  capturedViaCamera!: boolean;

  @ApiProperty({ example: true, description: 'Bắt buộc true — đã phát hiện khuôn mặt trong khung oval' })
  faceDetected!: boolean;

  @ApiProperty({ example: 12, minimum: 3, description: 'Số khung hình đã phân tích từ live camera' })
  livenessFramesCount!: number;

  @ApiProperty({ example: 0.42, minimum: 0.15, maximum: 1, description: 'Điểm chuyển động khuôn mặt (0.15 - 1.0)' })
  motionScore!: number;

  @ApiPropertyOptional({ default: true, example: true })
  kycConsent?: boolean;

  @ApiPropertyOptional({ default: true, example: true })
  gpsConsent?: boolean;

  @ApiPropertyOptional({
    example: '1997-05-15',
    description: 'Tùy chọn gửi kèm ngày sinh 18+ để hoàn tất cả 18+ và Face KYC trong 1 lần gọi',
  })
  birthDate?: string;

  @ApiPropertyOptional({ example: 'Minh Tuấn' })
  displayName?: string;

  @ApiPropertyOptional({ enum: GENDERS, example: 'male' })
  gender?: string;
}

export class KycLivenessVerifyResponseDto {
  @ApiProperty({ example: true })
  livenessPassed!: boolean;

  @ApiProperty({ example: true })
  kycVerified!: boolean;

  @ApiProperty({ example: false })
  requiresAgeVerification!: boolean;

  @ApiProperty({ example: false })
  requiresFaceKyc!: boolean;

  @ApiPropertyOptional({ example: false })
  kycReverifyRequired?: boolean;

  @ApiPropertyOptional({ nullable: true, example: null })
  kycReverifyReason?: string | null;

  @ApiProperty({ example: false })
  requiresOnboarding!: boolean;

  @ApiProperty({ example: 15 })
  trustScoreBonusApplied!: number;

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken!: string;

  @ApiProperty({ example: 'v8xK2p...base64url-refresh-token' })
  refreshToken!: string;

  @ApiProperty({ type: AuthUserSummaryDto })
  user!: AuthUserSummaryDto;
}

export class KycChallengeResponseDto {
  @ApiProperty({ enum: ['thumbs_up', 'hold_glass', 'peace_sign', 'wave'], example: 'thumbs_up' })
  gesture!: string;

  @ApiProperty({ example: 'Giơ ngón cái 👍 rõ khuôn mặt trước camera' })
  instruction!: string;

  @ApiProperty({ example: 15 })
  trustBonus!: number;
}

export class LogoutResponseDto {
  @ApiProperty({ example: 'Đăng xuất thành công.' })
  message!: string;
}


export class KycHandoffCreateResponseDto {
  @ApiProperty({ example: '7xP3aB9...24-bytes-base64url' })
  handoffToken!: string;

  @ApiProperty({ example: 'http://localhost:3000/kyc/handoff/7xP3aB9...' })
  handoffUrl!: string;

  @ApiProperty({ enum: ['thumbs_up', 'hold_glass', 'peace_sign', 'wave_hand'], example: 'thumbs_up' })
  gesture!: string;

  @ApiProperty({ example: 'Giơ ngón cái 👍 rõ khuôn mặt trước camera' })
  instruction!: string;

  @ApiPropertyOptional({ type: [KycLivenessStepDto] })
  livenessSteps?: KycLivenessStepDto[];

  @ApiPropertyOptional({ example: 3 })
  minFrames?: number;

  @ApiPropertyOptional({ example: 0.15 })
  minMotionScore?: number;

  @ApiProperty({ example: 600 })
  expiresInSeconds!: number;

  @ApiProperty({ example: '2026-12-04T10:15:00.000Z' })
  expiresAt!: string;
}

export class CompleteKycHandoffLivenessDto {
  @ApiProperty({ type: [String], example: ['turn_left_right', 'thumbs_up'] })
  completedSteps!: string[];

  @ApiProperty({ example: true })
  capturedViaCamera!: boolean;

  @ApiProperty({ example: true })
  faceDetected!: boolean;

  @ApiProperty({ example: 10 })
  livenessFramesCount!: number;

  @ApiProperty({ example: 0.38 })
  motionScore!: number;
}

export class CompleteKycHandoffSwaggerDto {
  @ApiPropertyOptional({
    example: '1997-05-15',
    description: 'Ngày sinh YYYY-MM-DD (nếu phiên Desktop chưa qua bước xác nhận 18+)',
  })
  birthDate?: string;

  @ApiPropertyOptional({ example: 'Minh Tuấn', minLength: 2, maxLength: 80 })
  displayName?: string;

  @ApiPropertyOptional({ enum: GENDERS, example: 'male' })
  gender?: string;

  @ApiPropertyOptional({ default: true, example: true })
  gpsConsent?: boolean;

  @ApiPropertyOptional({ default: true, example: true })
  kycConsent?: boolean;

  @ApiProperty({
    example: 'http://localhost:4000/uploads/kyc/550e8400-e29b-41d4-a716-446655440000.jpg',
    format: 'uri',
    description:
      'URL ảnh Selfie KYC nhận từ POST /api/media/kyc-handoff/:token/upload (Mobile chưa login) hoặc POST /api/media/upload?purpose=kyc',
  })
  kycSelfieUrl!: string;

  @ApiPropertyOptional({
    type: CompleteKycHandoffLivenessDto,
    description: 'Thông số xác thực người thật (Face Liveness) từ Camera Mobile',
  })
  liveness?: CompleteKycHandoffLivenessDto;
}

export class KycHandoffPublicInfoResponseDto {
  @ApiProperty({ example: '7xP3aB9...24-bytes-base64url' })
  handoffToken!: string;

  @ApiProperty({ enum: ['pending', 'completed'], example: 'pending' })
  status!: 'pending' | 'completed';

  @ApiProperty({ enum: ['thumbs_up', 'hold_glass', 'peace_sign', 'wave_hand'], example: 'thumbs_up' })
  gesture!: string;

  @ApiProperty({ example: 'Giơ ngón cái 👍 rõ khuôn mặt trước camera' })
  instruction!: string;

  @ApiPropertyOptional({ type: [KycLivenessStepDto] })
  livenessSteps?: KycLivenessStepDto[];

  @ApiPropertyOptional({ example: 3 })
  minFrames?: number;

  @ApiPropertyOptional({ example: 0.15 })
  minMotionScore?: number;

  @ApiProperty({ example: '2026-12-04T10:15:00.000Z' })
  expiresAt!: string;
}

export class KycHandoffStatusResponseDto {
  @ApiProperty({ example: '7xP3aB9...24-bytes-base64url' })
  handoffToken!: string;

  @ApiProperty({ enum: ['pending', 'completed'], example: 'completed' })
  status!: 'pending' | 'completed';

  @ApiProperty({ enum: ['thumbs_up', 'hold_glass', 'peace_sign', 'wave_hand'], example: 'thumbs_up' })
  gesture!: string;

  @ApiProperty({ example: 'Giơ ngón cái 👍 rõ khuôn mặt trước camera' })
  instruction!: string;

  @ApiProperty({ example: '2026-12-04T10:15:00.000Z' })
  expiresAt!: string;

  @ApiPropertyOptional({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken?: string;

  @ApiPropertyOptional({ example: 'v8xK2p...base64url-refresh-token' })
  refreshToken?: string;

  @ApiPropertyOptional({ type: AuthUserSummaryDto })
  user?: AuthUserSummaryDto;

  @ApiPropertyOptional({ example: true })
  kycVerified?: boolean;

  @ApiPropertyOptional({
    example: false,
    description: 'true nếu user hoàn tất Selfie KYC trên Mobile trước khi nhập ngày sinh 18+ trên Desktop',
  })
  requiresAgeVerification?: boolean;

  @ApiPropertyOptional({ example: 15 })
  trustScoreBonusApplied?: number;
}
