import { BadRequestException, Injectable } from '@nestjs/common';
import {
  calculateAge,
  DiscoveryQueryDto,
  YEMATA_CONSTANTS,
  YEMATA_ERROR_CODES,
} from '@yemata/shared';
import { REDIS_KEYS } from '../../common/constants/redis-keys';
import {
  formatPublicDistance,
  fuzzCoordinatesForSession,
} from '../../common/utils/geo-fuzzing.util';
import { DatabaseService } from '../../infrastructure/database/database.service';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { LiveSessionService } from '../live-session/live-session.service';

export interface DiscoveryScoreInput {
  distanceMeters: number;
  radiusMeters: number;
  candidateVibe: string;
  myVibe: string;
  candidateTimeSlot: string;
  myTimeSlot: string;
  trustScore: number;
  isKycVerified: boolean;
  isVerifiedTonight?: boolean;
}

/**
 * Pure Discovery Ranking Score function (FR-04 BR-04.2):
 * Score = (0.35 * S_distance) + (0.30 * S_vibe) + (0.20 * S_time) + (0.15 * S_trust)
 * + small bonus (+3, capped at 100) for optional "Vừa xác thực tối nay ✓" check-in badge.
 */
export function computeDiscoveryScore(input: DiscoveryScoreInput): number {
  const { distance, vibe, time, trust } = YEMATA_CONSTANTS.DISCOVERY_WEIGHTS;
  const sDistance = Math.max(
    0,
    Math.min(100, (1 - input.distanceMeters / Math.max(1, input.radiusMeters)) * 100),
  );
  const sVibe = input.candidateVibe === input.myVibe ? 100 : 30;
  const sTime = input.candidateTimeSlot === input.myTimeSlot ? 100 : 50;
  const sTrust = Math.min(100, input.trustScore + (input.isKycVerified ? 10 : 0));
  const tonightBonus = input.isVerifiedTonight ? 3 : 0;

  return Number(
    Math.min(
      100,
      distance * sDistance + vibe * sVibe + time * sTime + trust * sTrust + tonightBonus,
    ).toFixed(2),
  );
}

interface CandidateRow {
  session_id: string;
  user_id: string;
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
  trust_score: number;
  time_slot: string;
  vibe_category: string;
  bill_policy: string;
  status_quote: string | null;
  district_name: string | null;
  radar_lat: number;
  radar_lng: number;
  distance_meters: string;
  tonight_verified_at: string | null;
  expires_at: string;
}

interface NearbyTablePinRow {
  id: string;
  title: string;
  venue_name_custom: string;
  vibe_category: string;
  bill_policy: string;
  current_members: number;
  max_slots: number;
  filled_slots: number;
  estimated_bill_vnd: number | null;
  radar_lat: number;
  radar_lng: number;
  distance_meters: string;
}

@Injectable()
export class DiscoveryService {
  constructor(
    private readonly db: DatabaseService,
    private readonly redis: RedisService,
    private readonly liveSessionService: LiveSessionService,
  ) { }

  async getDiscoveryFeed(
    userId: string,
    subscriptionTier: string,
    query: DiscoveryQueryDto,
  ) {
    const mySession = await this.liveSessionService.getExactLocationInternal(userId);
    if (!mySession) {
      throw new BadRequestException({
        code: YEMATA_ERROR_CODES.LIVE_SESSION_REQUIRED_FOR_DISCOVERY,
        message: 'Bạn cần bật chế độ "Lên Đèn" trước khi khám phá bạn nhậu quanh đây.',
        detail: 'Call POST /api/sessions/live before requesting discovery feed.',
      });
    }

    const maxRadius =
      subscriptionTier === 'plus'
        ? YEMATA_CONSTANTS.PLUS_MAX_RADIUS_METERS
        : YEMATA_CONSTANTS.FREE_MAX_RADIUS_METERS;
    const radiusMeters = Math.min(query.radius, maxRadius);

    // 1. Hot Path: Redis GEOSEARCH (< 3ms)
    const geoDistances = new Map<string, number>();
    try {
      const rawGeo = (await this.redis.client.call(
        'GEOSEARCH',
        REDIS_KEYS.LIVE_SESSIONS_GEO,
        'FROMLONLAT',
        String(mySession.exact.lng),
        String(mySession.exact.lat),
        'BYRADIUS',
        String(radiusMeters),
        'm',
        'WITHDIST',
        'ASC',
        'COUNT',
        '100',
      )) as Array<[string, string]>;

      for (const entry of rawGeo) {
        const candidateId = entry[0];
        if (candidateId !== userId) {
          geoDistances.set(candidateId, Number(entry[1]));
        }
      }
    } catch {
      // Fallback to PostGIS below if Redis GEO unavailable
    }

    // 2. Exclusions: swiped in 24h (Redis Set) + super invites received (priority boost)
    const [seenIds, superInviteMap] = await Promise.all([
      this.redis.client.smembers(REDIS_KEYS.userSwipedSet(userId)),
      this.redis.client.hgetall(REDIS_KEYS.userSuperInvitesReceived(userId)),
    ]);

    const excludedUserIds = Array.from(new Set([userId, ...seenIds]));
    const geoCandidateIds = Array.from(geoDistances.keys()).filter(
      (id) => !excludedUserIds.includes(id),
    );

    // 3. Hydrate candidate profiles + fuzzed radar coordinates (NEVER exact_location!)
    const useRedisFilter = geoCandidateIds.length > 0;
    const candidatesRes = await this.db.query<CandidateRow>(
      `SELECT
         ls.id AS session_id,
         u.id AS user_id,
         u.display_name,
         u.birth_date::text,
         u.gender,
         u.job_title,
         u.avatar_url,
         u.photos,
         u.drinking_capacity,
         u.fav_drinks,
         u.fav_foods,
         u.style_tags,
         u.earned_badges,
         u.is_kyc_verified,
         u.trust_score,
         ls.time_slot,
         ls.vibe_category,
         ls.bill_policy,
         ls.status_quote,
         ls.district_name,
         ST_Y(ls.fuzzed_location::geometry) AS radar_lat,
         ST_X(ls.fuzzed_location::geometry) AS radar_lng,
         ROUND(ST_Distance(
           ls.exact_location,
           ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
         )::numeric, 0)::text AS distance_meters,
         ls.tonight_verified_at::text,
         ls.expires_at::text
       FROM live_sessions ls
       JOIN users u ON u.id = ls.user_id
       WHERE ls.is_active = TRUE
         AND ls.expires_at > NOW()
         AND ls.exact_location IS NOT NULL
         AND u.account_status = 'active'
         AND ls.user_id <> ALL($3::uuid[])
         AND ($4::boolean = FALSE OR ls.user_id = ANY($5::uuid[]))
         AND ST_DWithin(
           ls.exact_location,
           ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
           $6
         )
         AND ($7::text = 'all' OR ls.vibe_category = $7)
         AND ($8::text = 'all' OR ls.time_slot = $8)
         AND ($9::text = 'all' OR u.gender = $9)
         AND ($10::boolean = FALSE OR u.is_kyc_verified = TRUE)
         AND NOT EXISTS (
           SELECT 1 FROM blocks b
           WHERE (b.blocker_id = $11 AND b.blocked_id = ls.user_id)
              OR (b.blocker_id = ls.user_id AND b.blocked_id = $11)
         )
         AND NOT EXISTS (
           SELECT 1 FROM matches m
           WHERE m.created_at > NOW() - INTERVAL '24 hours'
             AND ((m.user_a_id = $11 AND m.user_b_id = ls.user_id)
               OR (m.user_a_id = ls.user_id AND m.user_b_id = $11))
         )
       LIMIT 60`,
      [
        mySession.exact.lng,
        mySession.exact.lat,
        excludedUserIds,
        useRedisFilter,
        geoCandidateIds.length > 0 ? geoCandidateIds : [userId],
        radiusMeters,
        query.vibe,
        query.timeSlot,
        query.gender,
        query.kycOnly,
        userId,
      ],
    );

    // 4. Rank candidates using FR-04 BR-04.2 formula + Super Invite priority push
    const cards = candidatesRes.rows
      .map((row) => {
        const distMeters = geoDistances.get(row.user_id) ?? Number(row.distance_meters);
        const { distanceKm, distanceLabel } = formatPublicDistance(distMeters);
        const superInviteNote = superInviteMap[row.user_id] ?? null;
        const isVerifiedTonight = Boolean(row.tonight_verified_at);
        const rankingScore = computeDiscoveryScore({
          distanceMeters: distMeters,
          radiusMeters,
          candidateVibe: row.vibe_category,
          myVibe: mySession.vibeCategory,
          candidateTimeSlot: row.time_slot,
          myTimeSlot: mySession.timeSlot,
          trustScore: row.trust_score,
          isKycVerified: row.is_kyc_verified,
          isVerifiedTonight,
        });

        return {
          sessionId: row.session_id,
          userId: row.user_id,
          displayName: row.display_name,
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
          isKycVerified: row.is_kyc_verified,
          isVerifiedTonight,
          tonightVerifiedAt: row.tonight_verified_at,
          liveBadgeLabel: isVerifiedTonight ? YEMATA_CONSTANTS.TONIGHT_LIVE_BADGE_LABEL : null,
          trustScore: row.trust_score,
          timeSlot: row.time_slot,
          vibeCategory: row.vibe_category,
          billPolicy: row.bill_policy,
          statusQuote: row.status_quote,
          districtName: row.district_name,
          // FUZZED coordinates ONLY (BR-05.1)
          radarLat: Number(row.radar_lat),
          radarLng: Number(row.radar_lng),
          radarLocation: {
            lat: Number(row.radar_lat),
            lng: Number(row.radar_lng),
          },
          distanceKm,
          distanceMeters: Math.round(distanceKm * 1000),
          distanceLabel,
          isSuperInvite: superInviteNote !== null,
          sentSuperInvite: superInviteNote !== null,
          superInviteNote,
          rankingScore,
          expiresAt: row.expires_at,
        };
      })
      .sort((a, b) => {
        if (a.isSuperInvite !== b.isSuperInvite) {
          return a.isSuperInvite ? -1 : 1;
        }
        return b.rankingScore - a.rankingScore;
      })
      .slice(0, query.limit);

    // 5. Fetch nearby open Group Tables for Radar teal pins (FR-05 BR-05.2)
    const tablesRes = await this.db.query<NearbyTablePinRow>(
      `SELECT
         gt.id, gt.title, gt.venue_name_custom, gt.vibe_category, gt.bill_policy,
         gt.current_members, gt.max_slots, gt.filled_slots, gt.estimated_bill_vnd,
         ST_Y(gt.fuzzed_location::geometry) AS radar_lat,
         ST_X(gt.fuzzed_location::geometry) AS radar_lng,
         ROUND(ST_Distance(
           gt.location,
           ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
         )::numeric, 0)::text AS distance_meters
       FROM group_tables gt
       WHERE gt.status = 'open'
         AND gt.expires_at > NOW()
         AND ST_DWithin(
           gt.location,
           ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
           $3
         )
       ORDER BY ST_Distance(gt.location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) ASC
       LIMIT 20`,
      [mySession.exact.lng, mySession.exact.lat, radiusMeters],
    );

    const nearbyGroupTables = tablesRes.rows.map((t) => {
      const { distanceKm, distanceLabel } = formatPublicDistance(Number(t.distance_meters));
      const radarLat = Number(t.radar_lat);
      const radarLng = Number(t.radar_lng);
      const remainingSlots = Math.max(
        0,
        t.max_slots - t.current_members - t.filled_slots,
      );
      return {
        id: t.id,
        title: t.title,
        venueName: t.venue_name_custom,
        vibeCategory: t.vibe_category,
        billPolicy: t.bill_policy,
        currentMembers: t.current_members,
        maxSlots: t.max_slots,
        filledSlots: t.filled_slots,
        remainingSlots,
        estimatedBillVnd: t.estimated_bill_vnd,
        lat: radarLat,
        lng: radarLng,
        radarLat,
        radarLng,
        distanceKm,
        distanceMeters: Math.round(distanceKm * 1000),
        distanceLabel,
      };
    });

    const radarPins = [
      ...cards.map((c) => ({
        pinType: 'individual' as const,
        pinColor: 'amber' as const,
        id: c.userId,
        label: c.displayName,
        vibeCategory: c.vibeCategory,
        isKycVerified: c.isKycVerified,
        isVerifiedTonight: c.isVerifiedTonight,
        liveBadgeLabel: c.liveBadgeLabel,
        trustScore: c.trustScore,
        radarLat: c.radarLat,
        radarLng: c.radarLng,
        distanceLabel: c.distanceLabel,
      })),
      ...nearbyGroupTables.map((t) => ({
        pinType: 'group_table' as const,
        pinColor: 'teal' as const,
        id: t.id,
        label: t.title,
        venueName: t.venueName,
        vibeCategory: t.vibeCategory,
        billPolicy: t.billPolicy,
        openSlots: t.remainingSlots,
        estimatedBillVnd: t.estimatedBillVnd,
        radarLat: t.radarLat,
        radarLng: t.radarLng,
        distanceLabel: t.distanceLabel,
      })),
    ];

    const myRadarCenter =
      mySession.fuzzed ??
      fuzzCoordinatesForSession(mySession.exact, mySession.sessionId);

    return {
      myRadarCenter,
      radiusMeters,
      totalCards: cards.length,
      totalCandidates: cards.length,
      cards,
      candidates: cards,
      radarPins,
      nearbyGroupTables,
    };
  }
}

