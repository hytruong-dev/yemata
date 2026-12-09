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

  @ApiProperty({ example: 15, description: 'Điểm Trust Score cộng thêm sau khi KYC Selfie' })
  trustScoreBonusApplied!: number;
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

  @ApiProperty({ example: 600 })
  expiresInSeconds!: number;

  @ApiProperty({ example: '2026-12-04T10:15:00.000Z' })
  expiresAt!: string;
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
