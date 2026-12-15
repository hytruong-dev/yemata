import { Injectable, NotFoundException } from '@nestjs/common';
import {
  calculateAge,
  isAdult,
  UpdateProfileDto,
  YEMATA_CONSTANTS,
  YEMATA_ERROR_CODES,
} from '@yemata/shared';
import { REDIS_KEYS } from '../../common/constants/redis-keys';
import { evaluateKycRisk, hasCompletedOnboardingProfile } from '../../common/utils/kyc-risk.util';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { RedisService } from '../../infrastructure/redis/redis.service';

interface ProfileRow {
  id: string;
  phone: string | null;
  email: string | null;
  display_name: string;
  birth_date: string;
  gender: string | null;
  job_title: string | null;
  avatar_url: string | null;
  photos: string[];
  drinking_capacity: string;
  fav_drinks: string[];
  fav_foods: string[];
  style_tags: string[];
  earned_badges: Record<string, number>;
  is_kyc_verified: boolean;
  kyc_verified_at: string | null;
  kyc_face_enrolled_at: string | null;
  kyc_reverify_required: boolean;
  kyc_reverify_reason: string | null;
  trust_score: number;
  account_status: string;
  subscription_tier: string;
  created_at: string;
}

@Injectable()
export class ProfileService {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
  ) {}

  async getMyProfile(userId: string) {
    const res = await this.db.query<ProfileRow>(
      `SELECT id, phone, email, display_name, birth_date::text, gender, job_title,
              avatar_url, photos, drinking_capacity, fav_drinks, fav_foods, style_tags,
              earned_badges, is_kyc_verified, kyc_verified_at::text, kyc_face_enrolled_at::text,
              kyc_reverify_required, kyc_reverify_reason, trust_score, account_status, subscription_tier,
              created_at::text
       FROM users WHERE id = $1`,
      [userId],
    );
    const row = res.rows[0];
    if (!row) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.PROFILE_NOT_FOUND,
        message: 'Không tìm thấy hồ sơ người dùng.',
        detail: `User ${userId} not found in users table.`,
      });
    }

    return {
      ...this.mapProfile(row),
      legalWarnings: YEMATA_CONSTANTS.LEGAL_WARNINGS,
    };
  }

  async updateMyProfile(userId: string, dto: UpdateProfileDto) {
    const res = await this.db.query<ProfileRow>(
      `UPDATE users
       SET display_name = COALESCE($2, display_name),
           gender = COALESCE($3, gender),
           job_title = COALESCE($4, job_title),
           kyc_reverify_required = CASE
             WHEN $5::text IS NOT NULL AND is_kyc_verified = TRUE AND avatar_url IS DISTINCT FROM $5::text
             THEN TRUE
             ELSE kyc_reverify_required
           END,
           kyc_reverify_reason = CASE
             WHEN $5::text IS NOT NULL AND is_kyc_verified = TRUE AND avatar_url IS DISTINCT FROM $5::text
             THEN 'avatar_changed'
             ELSE kyc_reverify_reason
           END,
           avatar_url = COALESCE($5, avatar_url),
           photos = COALESCE($6::jsonb, photos),
           drinking_capacity = COALESCE($7, drinking_capacity),
           fav_drinks = COALESCE($8::text[], fav_drinks),
           fav_foods = COALESCE($9::text[], fav_foods),
           style_tags = COALESCE($10::text[], style_tags),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, phone, email, display_name, birth_date::text, gender, job_title,
                 avatar_url, photos, drinking_capacity, fav_drinks, fav_foods, style_tags,
                 earned_badges, is_kyc_verified, kyc_verified_at::text, kyc_face_enrolled_at::text,
                 kyc_reverify_required, kyc_reverify_reason, trust_score, account_status, subscription_tier,
                 created_at::text`,
      [
        userId,
        dto.displayName ?? null,
        dto.gender ?? null,
        dto.jobTitle ?? null,
        dto.avatarUrl ?? null,
        dto.photos ? JSON.stringify(dto.photos) : null,
        dto.drinkingCapacity ?? null,
        dto.favDrinks ?? null,
        dto.favFoods ?? null,
        dto.styleTags ?? null,
      ],
    );

    if (!res.rows[0]) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.PROFILE_NOT_FOUND,
        message: 'Không tìm thấy hồ sơ người dùng.',
        detail: `User ${userId} not found in users table.`,
      });
    }

    return this.mapProfile(res.rows[0]);
  }

  /**
   * Decree 13/2023/ND-CP compliance (NFR 5.2): Permanent account & personal data deletion.
   */
  async deleteAccountPermanently(userId: string) {
    await this.redis.client
      .pipeline()
      .zrem(REDIS_KEYS.LIVE_SESSIONS_GEO, userId)
      .del(REDIS_KEYS.liveSessionMeta(userId))
      .del(REDIS_KEYS.userSwipedSet(userId))
      .del(REDIS_KEYS.userLikedSet(userId))
      .del(REDIS_KEYS.userSuperInvitesReceived(userId))
      .del(REDIS_KEYS.userLastPass(userId))
      .set(REDIS_KEYS.bannedUserFlag(userId), '1', 'EX', 86_400)
      .exec();

    const deleted = await this.db.query(`DELETE FROM users WHERE id = $1 RETURNING id`, [userId]);
    if (deleted.rows.length === 0) {
      throw new NotFoundException({
        code: YEMATA_ERROR_CODES.PROFILE_NOT_FOUND,
        message: 'Tài khoản không tồn tại.',
        detail: `User ${userId} already deleted or not found.`,
      });
    }

    return {
      deleted: true,
      message:
        'Tài khoản và toàn bộ dữ liệu cá nhân (hồ sơ, vị trí, KYC, tin nhắn) đã được xóa vĩnh viễn theo Nghị định 13/2023/NĐ-CP.',
    };
  }

  private mapProfile(row: ProfileRow) {
    const hasRealDob = Boolean(row.birth_date && !row.birth_date.startsWith('2099'));
    const risk = evaluateKycRisk(row);
    const isProfileCompleted = hasCompletedOnboardingProfile(row);
    return {
      id: row.id,
      phone: row.phone,
      email: row.email,
      displayName: row.display_name,
      birthDate: hasRealDob ? row.birth_date : null,
      age: calculateAge(row.birth_date),
      gender: row.gender,
      jobTitle: row.job_title,
      avatarUrl: row.avatar_url,
      photos: row.photos ?? [],
      drinkingCapacity: row.drinking_capacity,
      favDrinks: row.fav_drinks ?? [],
      favFoods: row.fav_foods ?? [],
      styleTags: row.style_tags ?? [],
      earnedBadges: row.earned_badges ?? {},
      isProfileCompleted,
      requiresProfileSetup: !isProfileCompleted,
      isAdultVerified: hasRealDob && isAdult(row.birth_date),
      isKycVerified: risk.isKycVerified,
      kycVerifiedAt: risk.kycVerifiedAt,
      kycFaceEnrolled: Boolean(row.kyc_face_enrolled_at),
      kycFaceEnrolledAt: row.kyc_face_enrolled_at,
      kycReverifyRequired: risk.kycReverifyRequired,
      kycReverifyReason: risk.kycReverifyReason,
      requiresFaceKyc: risk.requiresFaceKyc,
      trustScore: row.trust_score,
      accountStatus: row.account_status,
      subscriptionTier: row.subscription_tier,
      createdAt: row.created_at,
    };
  }
}

