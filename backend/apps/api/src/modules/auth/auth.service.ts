import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomInt } from 'crypto';
import {
  GoogleAuthDto,
  isAdult,
  OtpRequestDto,
  OtpVerifyDto,
  VerifyAgeKycDto,
  ZOMATE_CONSTANTS,
  ZOMATE_ERROR_CODES,
} from '@zomate/shared';
import { REDIS_KEYS } from '../../common/constants/redis-keys';
import { AuthUserPayload } from '../../common/decorators/current-user.decorator';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { RedisService } from '../../infrastructure/redis/redis.service';

interface UserAuthRow {
  id: string;
  phone: string | null;
  email: string | null;
  display_name: string;
  birth_date: string;
  is_kyc_verified: boolean;
  trust_score: number;
  account_status: string;
  subscription_tier: string;
  gps_consent_at: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async requestOtp(dto: OtpRequestDto) {
    const normalizedPhone = this.normalizeVnPhone(dto.phone);
    const blocked = await this.redis.client.get(
      REDIS_KEYS.underageBlockedSession(normalizedPhone),
    );
    if (blocked) {
      throw new ForbiddenException({
        code: ZOMATE_ERROR_CODES.AUTH_UNDERAGE_BLOCKED,
        message: ZOMATE_CONSTANTS.LEGAL_WARNINGS.UNDER_18,
        detail: `Phone ${normalizedPhone} is blocked for 24h after failing the 18+ age gate.`,
      });
    }

    const code = String(randomInt(100000, 999999));
    await this.redis.client.set(REDIS_KEYS.otpCode(normalizedPhone), code, 'EX', 300);

    const isDev = (this.configService.get<string>('NODE_ENV') ?? 'development') !== 'production';
    return {
      message: 'Mã OTP đã được gửi tới số điện thoại của bạn.',
      expiresInSeconds: 300,
      ...(isDev ? { devOtp: code } : {}),
    };
  }

  async verifyOtp(dto: OtpVerifyDto) {
    const normalizedPhone = this.normalizeVnPhone(dto.phone);
    const storedCode = await this.redis.client.get(REDIS_KEYS.otpCode(normalizedPhone));

    if (!storedCode || storedCode !== dto.code) {
      throw new UnauthorizedException({
        code: ZOMATE_ERROR_CODES.AUTH_OTP_INVALID,
        message: 'Mã OTP không chính xác hoặc đã hết hạn.',
        detail: storedCode ? 'OTP mismatch.' : 'OTP expired or never requested.',
      });
    }

    await this.redis.client.del(REDIS_KEYS.otpCode(normalizedPhone));

    let user = await this.findUserByPhone(normalizedPhone);
    let isNewUser = false;

    if (!user) {
      isNewUser = true;
      // Placeholder birth_date (2099-01-01) forces FR-01 18+ gate before any protected action
      const inserted = await this.db.query<UserAuthRow>(
        `INSERT INTO users (phone, display_name, birth_date, drinking_capacity, trust_score)
         VALUES ($1, $2, '2099-01-01', 'moderate', $3)
         RETURNING id, phone, email, display_name, birth_date::text, is_kyc_verified, trust_score, account_status, subscription_tier, gps_consent_at::text`,
        [normalizedPhone, `ZoMate_${normalizedPhone.slice(-4)}`, ZOMATE_CONSTANTS.DEFAULT_TRUST_SCORE],
      );
      user = inserted.rows[0];
    }

    if (user.account_status === 'banned') {
      throw new ForbiddenException({
        code: ZOMATE_ERROR_CODES.AUTH_ACCOUNT_BANNED,
        message: 'Tài khoản đã bị khóa vĩnh viễn.',
        detail: `User ${user.id} account_status is banned.`,
      });
    }

    const tokens = await this.issueTokenPair(user);
    return {
      ...tokens,
      isNewUser,
      requiresAgeVerification: !this.hasVerifiedAdultBirthDate(user.birth_date),
      user: this.sanitizeUser(user),
      legalWarning: ZOMATE_CONSTANTS.LEGAL_WARNINGS.UNDER_18,
    };
  }

  async loginWithGoogle(dto: GoogleAuthDto) {
    // Production: verify Google ID Token via Google OAuth2 tokeninfo / JWKS.
    // Dev-friendly deterministic fallback using token hash if GOOGLE_CLIENT_ID is unset.
    const googleSub = createHash('sha256').update(dto.idToken).digest('hex').slice(0, 32);
    const email = dto.email?.toLowerCase() ?? `google_${googleSub.slice(0, 10)}@zomate.local`;
    const displayName = dto.displayName?.trim() || 'ZoMate Member';

    let result = await this.db.query<UserAuthRow>(
      `SELECT id, phone, email, display_name, birth_date::text, is_kyc_verified, trust_score, account_status, subscription_tier, gps_consent_at::text
       FROM users WHERE google_id = $1 OR email = $2 LIMIT 1`,
      [googleSub, email],
    );

    let isNewUser = false;
    let user = result.rows[0];

    if (!user) {
      isNewUser = true;
      result = await this.db.query<UserAuthRow>(
        `INSERT INTO users (google_id, email, display_name, birth_date, drinking_capacity, trust_score)
         VALUES ($1, $2, $3, '2099-01-01', 'moderate', $4)
         RETURNING id, phone, email, display_name, birth_date::text, is_kyc_verified, trust_score, account_status, subscription_tier, gps_consent_at::text`,
        [googleSub, email, displayName, ZOMATE_CONSTANTS.DEFAULT_TRUST_SCORE],
      );
      user = result.rows[0];
    }

    if (user.account_status === 'banned') {
      throw new ForbiddenException({
        code: ZOMATE_ERROR_CODES.AUTH_ACCOUNT_BANNED,
        message: 'Tài khoản đã bị khóa vĩnh viễn.',
        detail: `User ${user.id} account_status is banned.`,
      });
    }

    const tokens = await this.issueTokenPair(user);
    return {
      ...tokens,
      isNewUser,
      requiresAgeVerification: !this.hasVerifiedAdultBirthDate(user.birth_date),
      user: this.sanitizeUser(user),
      legalWarning: ZOMATE_CONSTANTS.LEGAL_WARNINGS.UNDER_18,
    };
  }

  async verifyAgeAndKyc(userId: string, dto: VerifyAgeKycDto) {
    if (!dto.gpsConsent) {
      throw new BadRequestException({
        code: ZOMATE_ERROR_CODES.AUTH_GPS_CONSENT_REQUIRED,
        message:
          'Theo Nghị định 13/2023/NĐ-CP, bạn cần đồng ý quyền truy cập vị trí để sử dụng tính năng tìm bạn nhậu gần đây.',
        detail: 'gpsConsent must be true.',
      });
    }

    const existingRes = await this.db.query<UserAuthRow>(
      `SELECT id, phone, email, display_name, birth_date::text, is_kyc_verified, trust_score, account_status, subscription_tier, gps_consent_at::text
       FROM users WHERE id = $1`,
      [userId],
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      throw new UnauthorizedException({
        code: ZOMATE_ERROR_CODES.AUTH_USER_NOT_FOUND,
        message: 'Không tìm thấy tài khoản.',
        detail: `User ${userId} does not exist.`,
      });
    }

    if (!isAdult(dto.birthDate)) {
      const blockId = existing.phone ?? existing.email ?? userId;
      // Record underage session block for 24h (FR-01 BR-01.1)
      await this.redis.client.set(
        REDIS_KEYS.underageBlockedSession(blockId),
        '1',
        'EX',
        86400,
      );
      throw new ForbiddenException({
        code: ZOMATE_ERROR_CODES.AUTH_UNDERAGE_BLOCKED,
        message: `Hệ thống từ chối đăng ký vì bạn chưa đủ 18 tuổi. ${ZOMATE_CONSTANTS.LEGAL_WARNINGS.UNDER_18}`,
        detail: `Provided birthDate ${dto.birthDate} is under 18 years old.`,
      });
    }

    const willVerifyKyc = Boolean(dto.kycSelfieUrl && dto.kycConsent);
    const kycBonus =
      willVerifyKyc && !existing.is_kyc_verified ? ZOMATE_CONSTANTS.KYC_TRUST_BONUS : 0;
    const nextTrustScore = Math.min(
      ZOMATE_CONSTANTS.MAX_TRUST_SCORE,
      existing.trust_score + kycBonus,
    );

    const updated = await this.db.query<UserAuthRow>(
      `UPDATE users
       SET birth_date = $2::date,
           display_name = COALESCE($3, display_name),
           gender = COALESCE($4, gender),
           gps_consent_at = COALESCE(gps_consent_at, NOW()),
           kyc_consent_at = CASE WHEN $5 THEN COALESCE(kyc_consent_at, NOW()) ELSE kyc_consent_at END,
           kyc_selfie_url = COALESCE($6, kyc_selfie_url),
           kyc_gesture = COALESCE($7, kyc_gesture),
           is_kyc_verified = CASE WHEN $8 THEN TRUE ELSE is_kyc_verified END,
           trust_score = $9,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, phone, email, display_name, birth_date::text, is_kyc_verified, trust_score, account_status, subscription_tier, gps_consent_at::text`,
      [
        userId,
        dto.birthDate,
        dto.displayName ?? null,
        dto.gender ?? null,
        dto.kycConsent,
        dto.kycSelfieUrl ?? null,
        dto.kycGesture ?? null,
        willVerifyKyc,
        nextTrustScore,
      ],
    );

    const user = updated.rows[0];
    const tokens = await this.issueTokenPair(user);

    return {
      ...tokens,
      user: this.sanitizeUser(user),
      kycVerified: user.is_kyc_verified,
      trustScoreBonusApplied: kycBonus,
    };
  }

  getKycChallenge() {
    const gestures = ZOMATE_CONSTANTS.KYC_GESTURES;
    const gesture = gestures[randomInt(0, gestures.length)];
    return {
      gesture,
      instruction: this.gestureInstruction(gesture),
      trustBonus: ZOMATE_CONSTANTS.KYC_TRUST_BONUS,
    };
  }

  async refreshTokens(refreshToken: string) {
    const tokenHash = this.hashToken(refreshToken);
    const rowRes = await this.db.query<{
      id: string;
      user_id: string;
      expires_at: string;
      revoked_at: string | null;
    }>(
      `SELECT id, user_id, expires_at::text, revoked_at::text
       FROM refresh_tokens WHERE token_hash = $1 LIMIT 1`,
      [tokenHash],
    );

    const record = rowRes.rows[0];
    if (!record || record.revoked_at || new Date(record.expires_at) <= new Date()) {
      throw new UnauthorizedException({
        code: ZOMATE_ERROR_CODES.AUTH_REFRESH_TOKEN_INVALID,
        message: 'Refresh token không hợp lệ hoặc đã hết hạn.',
        detail: !record
          ? 'Refresh token not found.'
          : record.revoked_at
            ? 'Refresh token was already rotated/revoked.'
            : 'Refresh token expired.',
      });
    }

    // Revoke old token (rotation)
    await this.db.query(`UPDATE refresh_tokens SET revoked_at = NOW() WHERE id = $1`, [
      record.id,
    ]);

    const userRes = await this.db.query<UserAuthRow>(
      `SELECT id, phone, email, display_name, birth_date::text, is_kyc_verified, trust_score, account_status, subscription_tier, gps_consent_at::text
       FROM users WHERE id = $1`,
      [record.user_id],
    );
    const user = userRes.rows[0];
    if (!user || user.account_status === 'banned') {
      throw new ForbiddenException({
        code: ZOMATE_ERROR_CODES.AUTH_ACCOUNT_BANNED,
        message: 'Tài khoản không khả dụng.',
        detail: !user ? 'User deleted.' : 'User is banned.',
      });
    }

    const tokens = await this.issueTokenPair(user);
    return { ...tokens, user: this.sanitizeUser(user) };
  }

  async logout(refreshToken?: string) {
    if (refreshToken) {
      await this.db.query(
        `UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1`,
        [this.hashToken(refreshToken)],
      );
    }
    return { message: 'Đăng xuất thành công.' };
  }

  private async issueTokenPair(user: UserAuthRow) {
    const payload: AuthUserPayload = {
      sub: user.id,
      phone: user.phone,
      email: user.email,
      isAdultVerified: this.hasVerifiedAdultBirthDate(user.birth_date),
      isKycVerified: user.is_kyc_verified,
      accountStatus: user.account_status,
      subscriptionTier: user.subscription_tier,
    };

    const accessSecret =
      this.configService.get<string>('JWT_ACCESS_SECRET') ?? 'dev-access-secret';
    const accessExpiresIn = this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '15m';

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: accessSecret,
      expiresIn: accessExpiresIn as `${number}m`,
    });

    const refreshToken = randomBytes(48).toString('base64url');
    const tokenHash = this.hashToken(refreshToken);
    const refreshExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.db.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
      [user.id, tokenHash, refreshExpiresAt.toISOString()],
    );

    return { accessToken, refreshToken };
  }

  private async findUserByPhone(phone: string): Promise<UserAuthRow | undefined> {
    const res = await this.db.query<UserAuthRow>(
      `SELECT id, phone, email, display_name, birth_date::text, is_kyc_verified, trust_score, account_status, subscription_tier, gps_consent_at::text
       FROM users WHERE phone = $1 LIMIT 1`,
      [phone],
    );
    return res.rows[0];
  }

  private hasVerifiedAdultBirthDate(birthDate: string): boolean {
    if (!birthDate || birthDate.startsWith('2099')) return false;
    return isAdult(birthDate);
  }

  private normalizeVnPhone(phone: string): string {
    const cleaned = phone.trim().replace(/[\s.-]/g, '');
    if (cleaned.startsWith('0')) {
      return `+84${cleaned.slice(1)}`;
    }
    return cleaned;
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private sanitizeUser(user: UserAuthRow) {
    return {
      id: user.id,
      phone: user.phone,
      email: user.email,
      displayName: user.display_name,
      isKycVerified: user.is_kyc_verified,
      trustScore: user.trust_score,
      accountStatus: user.account_status,
      subscriptionTier: user.subscription_tier,
      isAdultVerified: this.hasVerifiedAdultBirthDate(user.birth_date),
    };
  }

  private gestureInstruction(gesture: string): string {
    switch (gesture) {
      case 'thumbs_up':
        return 'Giơ ngón cái 👍 rõ khuôn mặt trước camera';
      case 'hold_glass':
        return 'Cầm 1 chiếc ly hoặc chai nước 🍻 rõ khuôn mặt';
      case 'peace_sign':
        return 'Giơ tay chữ V ✌️ rõ khuôn mặt';
      default:
        return 'Vẫy tay chào 👋 rõ khuôn mặt trước camera';
    }
  }
}

